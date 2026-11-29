import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  audit,
  customerTransaction,
  lockCart,
  readCheckoutCart,
} from "./commerce.js";
import { HttpError } from "./identity.js";
import { lockPilotOrder } from "./pilot-fulfilment.js";

const field = (max) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}]+$/u);
const details = {
  recipient: field(100),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9 -]{6,18}[0-9]$/)
    .refine(
      (value) =>
        value.replace(/[^0-9]/g, "").length >= 8 &&
        value.replace(/[^0-9]/g, "").length <= 15,
    ),
  email: z.email().max(254).optional(),
};
export const pilotDetails = z.discriminatedUnion("method", [
  z.strictObject({ ...details, method: z.literal("pickup") }),
  z.strictObject({
    ...details,
    method: z.literal("delivery"),
    address: z.strictObject({
      street: field(160),
      area: field(80),
      town: field(80),
    }),
  }),
]);
const quoteId = z.uuid();
const signature = z.string().regex(/^[0-9a-f]{64}$/);
export const pilotConfirmation = z.strictObject({
  details: pilotDetails,
  idempotency_key: z.uuid(),
  quote_id: quoteId,
  expires_at: z.number().int().positive(),
  quote_signature: signature,
});

const quoteLifetimeMs = 5 * 60 * 1000;

async function snapshot(db, customerId, recipient, reserve) {
  const { lines, pickup, subtotal } = await readCheckoutCart(
    db,
    customerId,
    reserve,
  );
  let shipping = 0;
  if (recipient.method === "delivery") {
    const {
      rows: [rate],
    } = await db.query(
      `select shipping_minor from shopsure.pilot_delivery_rates
       where pickup_site_id=$1 and town_key=lower($2)`,
      [pickup.id, recipient.address.town],
    );
    if (!rate) throw new HttpError(409, "pilot_delivery_unavailable");
    shipping = rate.shipping_minor;
  }
  return {
    mode: "no_money_pilot",
    currency: "USD",
    recipient,
    pickup_site: recipient.method === "pickup" ? pickup : null,
    subtotal_minor: subtotal,
    shipping_minor: shipping,
    total_minor: subtotal + shipping,
    items: lines.map(({ id, name, size, colour, quantity, unit_minor }) => ({
      variant_id: id,
      name,
      size,
      ...(colour && { colour }),
      quantity,
      unit_minor,
    })),
  };
}

function sign(secret, customerId, quoteId, expiresAt, data) {
  return createHmac("sha256", secret)
    .update(
      JSON.stringify([
        "shopsure-pilot-quote-v1",
        customerId,
        quoteId,
        expiresAt,
        data,
      ]),
    )
    .digest("hex");
}

export function quotePilotCheckout(pool, secret, customerId, details) {
  return customerTransaction(pool, customerId, async (db) => {
    const quote = await snapshot(db, customerId, details, false);
    const quote_id = randomUUID();
    const expires_at = Date.now() + quoteLifetimeMs;
    return {
      ...quote,
      quote_id,
      expires_at,
      quote_signature: sign(secret, customerId, quote_id, expires_at, quote),
    };
  });
}

export function confirmPilotCheckout(pool, secret, customerId, input) {
  return customerTransaction(pool, customerId, async (db) => {
    const { idempotency_key, quote_id, expires_at, quote_signature, details } =
      input;
    await lockCart(db, customerId);
    const {
      rows: [prior],
    } = await db.query(
      `select id, snapshot, created_at, canceled_at, checkout_key, quote_id, quote_expires_at, quote_signature
       from shopsure.pilot_orders
       where customer_id=$1 and (checkout_key=$2 or quote_id=$3)
       order by (checkout_key=$2) desc limit 1`,
      [customerId, idempotency_key, quote_id],
    );
    if (prior) {
      if (
        prior.checkout_key !== idempotency_key ||
        prior.quote_signature !== quote_signature ||
        prior.quote_id !== quote_id ||
        prior.quote_expires_at !== String(expires_at) ||
        JSON.stringify(pilotDetails.parse(prior.snapshot.recipient)) !==
          JSON.stringify(details)
      ) {
        throw new HttpError(409, "pilot_checkout_conflict");
      }
      if (prior.canceled_at) throw new HttpError(409, "pilot_order_canceled");
      return {
        created: false,
        order: {
          id: prior.id,
          created_at: prior.created_at,
          ...prior.snapshot,
        },
      };
    }
    if (expires_at <= Date.now())
      throw new HttpError(409, "pilot_quote_expired");
    const quote = await snapshot(db, customerId, details, true);
    const expected = sign(secret, customerId, quote_id, expires_at, quote);
    if (
      !timingSafeEqual(
        Buffer.from(expected, "hex"),
        Buffer.from(quote_signature, "hex"),
      )
    ) {
      throw new HttpError(409, "pilot_quote_changed");
    }
    if (expires_at <= Date.now())
      throw new HttpError(409, "pilot_quote_expired");
    const id = randomUUID();
    const {
      rows: [{ created_at }],
    } = await db.query(
      `insert into shopsure.pilot_orders(id,customer_id,checkout_key,quote_id,quote_expires_at,quote_signature,snapshot)
       values($1,$2,$3,$4,$5,$6,$7) returning created_at`,
      [
        id,
        customerId,
        idempotency_key,
        quote_id,
        expires_at,
        quote_signature,
        quote,
      ],
    );
    await db.query(
      `insert into shopsure.pilot_pickups(id,customer_id,centre_id,method,delivery_address,items)
       values($1,$2,$3,$4,$5,$6)`,
      [
        id,
        customerId,
        quote.pickup_site?.id ?? null,
        details.method,
        details.method === "delivery" ? details.address : null,
        JSON.stringify(quote.items),
      ],
    );
    for (const line of quote.items) {
      await db.query(
        "update shopsure.variants set stock=stock-$2 where id=$1",
        [line.variant_id, line.quantity],
      );
    }
    await db.query("delete from shopsure.cart_items where customer_id=$1", [
      customerId,
    ]);
    await audit(db, customerId, "pilot_order_confirmed", id);
    return { created: true, order: { id, created_at, ...quote } };
  });
}

export function pilotOrders(pool, customerId, id = null) {
  return customerTransaction(pool, customerId, async (db) => {
    const { rows } = await db.query(
      `select o.id, o.created_at,
              coalesce(p.status, case when canceled_at is null then 'pilot_confirmed' else 'pilot_canceled' end) as status,
              p.method, snapshot->'items' as items,
              snapshot->'subtotal_minor' as subtotal_minor,
              snapshot->'shipping_minor' as shipping_minor,
              snapshot->'total_minor' as total_minor,
              coalesce(snapshot->>'currency','USD') as currency,
              snapshot->>'rate_version' as rate_version,
              snapshot->>'effective_rate' as effective_rate,
              snapshot->'canonical_usd' as canonical_usd
       from shopsure.pilot_orders o left join shopsure.pilot_pickups p on p.id=o.id
       where o.customer_id=$1 and ($2::uuid is null or o.id=$2)
       order by o.created_at desc, o.id desc limit 100`,
      [customerId, id],
    );
    return rows;
  });
}

export function cancelPilotOrder(pool, customerId, id) {
  return customerTransaction(pool, customerId, async (db) => {
    await lockPilotOrder(db, id);
    const {
      rows: [order],
    } = await db.query(
      `select id,canceled_at, snapshot->'items' as items from shopsure.pilot_orders
       where id=$1 and customer_id=$2 for update`,
      [id, customerId],
    );
    if (!order) throw new HttpError(404, "order_not_found");
    if (!order.canceled_at) {
      const {
        rows: [pickup],
      } = await db.query(
        "select status from shopsure.pilot_pickups where id=$1",
        [id],
      );
      if (pickup && pickup.status !== "pilot_confirmed")
        throw new HttpError(409, "pilot_order_transition_conflict");
      if (pickup) {
        const { rowCount } = await db.query(
          "update shopsure.pilot_pickups set status='pilot_canceled' where id=$1 and status='pilot_confirmed'",
          [id],
        );
        if (rowCount !== 1)
          throw new HttpError(409, "pilot_order_transition_conflict");
      }
      // Checkout snapshots store lines in variant ID order, matching the reservation locks.
      for (const item of order.items) {
        await db.query(
          "update shopsure.variants set stock=stock+$2 where id=$1",
          [item.variant_id, item.quantity],
        );
      }
      await db.query(
        "update shopsure.pilot_orders set canceled_at=now() where id=$1",
        [id],
      );
      await audit(db, customerId, "pilot_order_canceled", order.id);
    }
    return { id: order.id, status: "pilot_canceled" };
  });
}
