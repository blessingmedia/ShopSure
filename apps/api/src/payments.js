import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

const origin = "https://www.paynow.co.zw";
const limit = 16 * 1024;
const statusSchema = z.object({
  reference: z.uuid(),
  paynowreference: z.string().regex(/^\d{1,30}$/),
  amount: z.string().regex(/^\d{1,7}\.\d{2}$/),
  currency: z.literal("USD").optional(),
  status: z.string().max(40),
  pollurl: z.url(),
});

function signature(params, key) {
  return createHash("sha512")
    .update([...params.values()].join("") + key)
    .digest();
}

function verify(text, key) {
  const params = new URLSearchParams(text);
  const fields = new URLSearchParams();
  for (const [name, value] of params) {
    const field = name.toLowerCase();
    if (fields.has(field)) throw new HttpError(400, "invalid_payment_message");
    fields.set(field, value);
  }
  const hash = fields.get("hash");
  fields.delete("hash");
  if (
    !hash ||
    !/^[a-f0-9]{128}$/i.test(hash) ||
    !timingSafeEqual(signature(fields, key), Buffer.from(hash, "hex"))
  ) {
    throw new HttpError(400, "invalid_payment_message");
  }
  return Object.fromEntries(fields);
}

function providerUrl(value, path) {
  const url = new URL(value);
  if (
    url.origin !== origin ||
    url.username ||
    url.password ||
    !url.pathname.toLowerCase().startsWith(path)
  ) {
    throw new HttpError(502, "invalid_provider_url");
  }
  return url.href;
}

async function boundedText(response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const parts = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(parts).toString("utf8");
      length += value.byteLength;
      if (length > limit) throw new HttpError(502, "invalid_provider_response");
      parts.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

async function providerFetch(fetcher, url, body) {
  try {
    const response = await fetcher(url, {
      method: "POST",
      body,
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: { "content-type": "application/x-www-form-urlencoded" },
    });
    if (!response.ok) throw new Error();
    return await boundedText(response);
  } catch {
    throw new HttpError(502, "payment_provider_unavailable");
  }
}

function asMinor(amount) {
  const [whole, cents] = amount.split(".");
  return Number(whole) * 100 + Number(cents);
}

export function createPayments(pool, config, fetcher = fetch) {
  const key = config.PAYNOW_INTEGRATION_KEY;

  async function initiate(order) {
    const amount = `${Math.floor(order.total_minor / 100)}.${String(order.total_minor % 100).padStart(2, "0")}`;
    const payload = new URLSearchParams({
      id: config.PAYNOW_INTEGRATION_ID,
      reference: order.id,
      amount,
      additionalinfo: "ShopSure sandbox order",
      returnurl: `${config.BETTER_AUTH_URL}/payments/return`,
      resulturl: `${config.BETTER_AUTH_URL}/api/payments/paynow/callback`,
      authemail: config.PAYNOW_TEST_EMAIL,
      merchanttrace: order.id.replaceAll("-", ""),
      status: "Message",
    });
    payload.set("hash", signature(payload, key).toString("hex").toUpperCase());
    const text = await providerFetch(
      fetcher,
      `${origin}/interface/initiatetransaction`,
      payload,
    );
    let paymentUrl, pollUrl;
    try {
      const fields = verify(text, key);
      if (fields.status?.toLowerCase() !== "ok") throw new Error();
      paymentUrl = providerUrl(fields.browserurl, "/payment/");
      pollUrl = providerUrl(fields.pollurl, "/interface/checkpayment");
    } catch {
      throw new HttpError(502, "payment_initiation_unconfirmed");
    }
    await pool.query(
      "update shopsure.orders set payment_url=$2,poll_url=$3 where id=$1",
      [order.id, paymentUrl, pollUrl],
    );
    return { ...order, payment_url: paymentUrl };
  }

  async function reconcile(orderId, customerId) {
    const {
      rows: [order],
    } = await pool.query(
      `
      select id,status,poll_url,total_minor from shopsure.orders
      where id=$1 and ($2::text is null or customer_id=$2)`,
      [orderId, customerId],
    );
    if (!order) throw new HttpError(404, "order_not_found");
    if (order.status !== "awaiting_payment")
      return { id: orderId, status: order.status };
    if (!order.poll_url)
      throw new HttpError(503, "payment_initiation_unconfirmed");
    const response = await providerFetch(
      fetcher,
      providerUrl(order.poll_url, "/interface/checkpayment"),
    );
    let fields;
    try {
      fields = statusSchema.parse(verify(response, key));
      // This checkout stores USD minor units. A callback is only a prompt to poll.
      if (
        fields.currency !== "USD" ||
        fields.reference !== orderId ||
        asMinor(fields.amount) !== order.total_minor ||
        providerUrl(fields.pollurl, "/interface/checkpayment") !==
          order.poll_url
      )
        throw new Error();
    } catch {
      throw new HttpError(502, "invalid_provider_response");
    }

    const providerStatus = fields.status.toLowerCase();
    const next = ["paid", "awaiting delivery", "delivered"].includes(
      providerStatus,
    )
      ? "paid"
      : providerStatus === "cancelled"
        ? "payment_cancelled"
        : null;
    if (!next) return { id: orderId, status: order.status };

    return transaction(pool, async (db) => {
      const {
        rows: [current],
      } = await db.query(
        "select status from shopsure.orders where id=$1 for update",
        [orderId],
      );
      if (current.status !== "awaiting_payment")
        return { id: orderId, status: current.status };
      if (next === "payment_cancelled") {
        await db.query(
          `select v.id from shopsure.variants v join shopsure.order_items i on i.variant_id=v.id
          where i.order_id=$1 order by v.id for update of v`,
          [orderId],
        );
        await db.query(
          `update shopsure.variants v set stock=v.stock+i.quantity from shopsure.order_items i
          where i.order_id=$1 and i.variant_id=v.id`,
          [orderId],
        );
      }
      await db.query(
        "update shopsure.orders set status=$2,provider_reference=$3 where id=$1",
        [orderId, next, fields.paynowreference],
      );
      await audit(
        db,
        null,
        next === "paid" ? "payment_confirmed" : "payment_cancelled",
        orderId,
      );
      return { id: orderId, status: next };
    });
  }

  async function callback(text) {
    const parsed = statusSchema.safeParse(verify(text, key));
    if (!parsed.success) throw new HttpError(400, "invalid_payment_message");
    await reconcile(parsed.data.reference, null);
  }

  return { initiate, reconcile, callback };
}
