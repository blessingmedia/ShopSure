import { hasPremium } from "./premium.js";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { convertMinor } from "../../../packages/core/domain/exchange-rate.js";
import {
  audit,
  customerTransaction,
  lockCart,
  readCheckoutCart,
} from "./commerce.js";
import { HttpError } from "./identity.js";
import { lockPilotOrder } from "./pilot-fulfilment.js";
import { recordPilotStudioOrder } from "./pilot-studio-fulfilment.js";
import { readPilotCollectionOption } from "./pilot-collection-rates.js";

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
  z.strictObject({
    ...details,
    method: z.literal("pickup"),
    collection: z
      .strictObject({
        id: z.uuid().transform((value) => value.toLowerCase()),
        city: field(80),
      })
      .optional(),
  }),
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
export const pilotQuoteInput = z.union([
  pilotDetails,
  z.strictObject({
    currency: z.literal("ZWG").optional(),
    details: pilotDetails,
    checkout_group: z
      .uuid()
      .transform((value) => value.toLowerCase())
      .optional(),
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
  checkout_group: z
    .uuid()
    .transform((value) => value.toLowerCase())
    .optional(),
});

const quoteLifetimeMs = 5 * 60 * 1000;

function checkoutItems(lines) {
  return lines.map(({ id, name, size, colour, quantity, unit_minor }) => ({
    variant_id: id,
    name,
    size,
    ...(colour && { colour }),
    quantity,
    unit_minor,
  }));
}

async function snapshot(
  db,
  recipient,
  { lines, pickup, subtotal, origins },
  collectionOnly,
  lock = false,
) {
  if (origins.length > 1) {
    if (!collectionOnly && recipient.method === "pickup")
      throw new HttpError(409, "collection_centre_required");
    // Bill each distinct route once and require coverage from every origin.
    const legs = [];
    for (const id of origins) {
      legs.push(
        await snapshot(
          db,
          recipient,
          {
            lines: [],
            subtotal: 0,
            pickup: { id },
            origins: [id],
          },
          collectionOnly,
          lock,
        ),
      );
    }
    const shipping = legs.reduce((sum, leg) => sum + leg.shipping_minor, 0);
    const { delivery_distance_m, ...base } = legs[0];
    return {
      ...base,
      subtotal_minor: subtotal,
      shipping_minor: shipping,
      total_minor: subtotal + shipping,
      items: checkoutItems(lines),
    };
  }
  let shipping = 0;
  let distance;
  if (collectionOnly) {
    if (recipient.method !== "pickup")
      throw new HttpError(409, "collection_only");
    if (!recipient.collection)
      throw new HttpError(409, "collection_centre_required");
    const option = await readPilotCollectionOption(
      db,
      pickup.id,
      recipient.collection.city,
      recipient.collection.id,
      lock,
    );
    if (!option) throw new HttpError(409, "collection_centre_unavailable");
    pickup = { id: option.id, name: option.name, city: option.city };
    shipping = option.shipping_minor;
    distance = option.distance_m ?? undefined;
  } else if (recipient.method === "pickup" && recipient.collection) {
    throw new HttpError(409, "collection_centre_unavailable");
  }
  if (recipient.method === "delivery") {
    const {
      rows: [{ area_rates }],
    } = await db.query(
      "select to_regclass('shopsure.pilot_delivery_area_rates') is not null as area_rates",
    );
    const route = area_rates
      ? `select to_jsonb(area) as tariff, 0 as priority
         from shopsure.pilot_delivery_area_rates area
         where area.pickup_site_id=$1 and area.town_key=lower($2) and area.area_key=lower($3)
         union all`
      : "";
    const {
      rows: [rate],
    } = await db.query(
      `select (tariff->>'shipping_minor')::integer as shipping_minor,
              (tariff->>'distance_m')::integer as distance_m,
              (tariff->>'per_km_milli_minor')::integer as per_km_milli_minor,
              (tariff->>'base_minor')::integer as base_minor,
              (tariff->>'minimum_minor')::integer as minimum_minor
       from (${route}
         select to_jsonb(town) as tariff, 1 as priority
         from shopsure.pilot_delivery_rates town
         where town.pickup_site_id=$1 and town.town_key=lower($2)
       ) rates order by priority limit 1`,
      [
        pickup.id,
        recipient.address.town,
        ...(area_rates ? [recipient.address.area] : []),
      ],
    );
    if (!rate) throw new HttpError(409, "pilot_delivery_unavailable");
    distance = rate.distance_m ?? undefined;
    shipping =
      distance === undefined
        ? rate.shipping_minor
        : Math.max(
            rate.minimum_minor,
            rate.base_minor +
              Math.floor(
                (distance * rate.per_km_milli_minor + 500000) / 1000000,
              ),
          );
  }
  return {
    mode: "no_money_pilot",
    currency: "USD",
    recipient,
    pickup_site: recipient.method === "pickup" ? pickup : null,
    subtotal_minor: subtotal,
    shipping_minor: shipping,
    ...(distance !== undefined && { delivery_distance_m: distance }),
    total_minor: subtotal + shipping,
    items: checkoutItems(lines),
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

function zigSnapshot(usd, { rateVersion, effectiveRate }) {
  try {
    const items = usd.items.map((item) => {
      const unit_minor = convertMinor(item.unit_minor, effectiveRate);
      const line_minor = unit_minor * item.quantity;
      if (!Number.isSafeInteger(line_minor))
        throw new RangeError("Line amount is too large");
      return { ...item, unit_minor, line_minor };
    });
    const subtotal_minor = items.reduce(
      (sum, line) => sum + line.line_minor,
      0,
    );
    const shipping_minor = convertMinor(usd.shipping_minor, effectiveRate);
    const total_minor = subtotal_minor + shipping_minor;
    if (!Number.isSafeInteger(total_minor))
      throw new RangeError("Order amount is too large");
    return {
      ...usd,
      currency: "ZWG",
      rate_version: rateVersion,
      effective_rate: effectiveRate,
      items,
      subtotal_minor,
      shipping_minor,
      total_minor,
      canonical_usd: {
        currency: "USD",
        items: usd.items.map(({ variant_id, unit_minor, quantity }) => ({
          variant_id,
          unit_minor,
          quantity,
          line_minor: unit_minor * quantity,
        })),
        subtotal_minor: usd.subtotal_minor,
        shipping_minor: usd.shipping_minor,
        total_minor: usd.total_minor,
      },
    };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw new HttpError(409, "pilot_zwg_amount_out_of_range");
  }
}

export function quotePilotCheckout(
  pool,
  secret,
  customerId,
  input,
  exchangeRate,
  collectionOnly = false,
  studioFulfilment = false,
) {
  return customerTransaction(pool, customerId, async (db) => {
    const wrapped = "details" in input;
    const zwg = wrapped && input.currency === "ZWG";
    const group = wrapped ? input.checkout_group : undefined;
    const cart = await readCheckoutCart(
      db,
      customerId,
      false,
      group,
      studioFulfilment,
    );
    const usd = await snapshot(
      db,
      wrapped ? input.details : input,
      cart,
      collectionOnly,
    );
    if (group) usd.checkout_group = group;
    const rate = zwg ? await exchangeRate(db, "share") : null;
    if (zwg && rate.availability !== "available")
      throw new HttpError(409, "pilot_zwg_unavailable");
    const quote = zwg ? zigSnapshot(usd, rate) : usd;
    const quote_id = randomUUID();
    const expires_at = Date.now() + quoteLifetimeMs;
    if (zwg) {
      const { recipient, ...amounts } = quote;
      await db.query(
        "delete from shopsure.pilot_zwg_quotes where customer_id=$1 and expires_at <= $2",
        [customerId, expires_at - quoteLifetimeMs],
      );
      await db.query(
        "insert into shopsure.pilot_zwg_quotes (id,customer_id,rate_version,expires_at,snapshot) values($1,$2,$3,$4,$5)",
        [quote_id, customerId, rate.rateVersion, expires_at, amounts],
      );
    }
    return {
      ...quote,
      quote_id,
      expires_at,
      quote_signature: sign(secret, customerId, quote_id, expires_at, quote),
    };
  });
}

export function confirmPilotCheckout(
  pool,
  secret,
  customerId,
  input,
  exchangeRate,
  exchangeEnabled,
  studioFulfilment = false,
  premiumEnabled = false,
  collectionOnly = false,
) {
  return customerTransaction(pool, customerId, async (db) => {
    const {
      idempotency_key,
      quote_id,
      expires_at,
      quote_signature,
      details,
      checkout_group,
    } = input;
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
        prior.snapshot.checkout_group !== checkout_group ||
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
    const persisted =
      exchangeEnabled &&
      (
        await db.query(
          "select rate_version,expires_at from shopsure.pilot_zwg_quotes where id=$1 and customer_id=$2",
          [quote_id, customerId],
        )
      ).rows[0];
    const cart = await readCheckoutCart(
      db,
      customerId,
      true,
      checkout_group,
      studioFulfilment,
    );
    const usd = await snapshot(db, details, cart, collectionOnly, true);
    if (checkout_group) usd.checkout_group = checkout_group;
    let quote = usd;
    if (persisted) {
      const rate = await exchangeRate(db, "share");
      if (
        rate.availability !== "available" ||
        rate.rateVersion !== persisted.rate_version ||
        String(expires_at) !== persisted.expires_at
      ) {
        throw new HttpError(409, "pilot_quote_changed");
      }
      quote = zigSnapshot(usd, rate);
    }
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
    const priorityDelivery =
      premiumEnabled &&
      details.method === "delivery" &&
      (await hasPremium(db, customerId));
    await db.query(
      `insert into shopsure.pilot_pickups(id,customer_id,centre_id,method,delivery_address,items${premiumEnabled ? ",priority_delivery" : ""})
       values($1,$2,$3,$4,$5,$6${premiumEnabled ? ",$7" : ""})`,
      [
        id,
        customerId,
        quote.pickup_site?.id ?? null,
        details.method,
        details.method === "delivery" ? details.address : null,
        JSON.stringify(quote.items),
        ...(premiumEnabled ? [priorityDelivery] : []),
      ],
    );
    if (studioFulfilment) {
      const bySku = new Map(quote.items.map((item) => [item.variant_id, item]));
      for (const [seller, lines] of Map.groupBy(
        cart.lines,
        (line) => line.retailer_id,
      )) {
        await recordPilotStudioOrder(
          db,
          id,
          seller,
          lines.map((line) => bySku.get(line.id)),
        );
      }
    }
    for (const line of quote.items) {
      await db.query(
        "update shopsure.variants set stock=stock-$2 where id=$1",
        [line.variant_id, line.quantity],
      );
    }
    await db.query(
      "delete from shopsure.cart_items where customer_id=$1 and variant_id=any($2::uuid[])",
      [customerId, cart.lines.map(({ id }) => id)],
    );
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
