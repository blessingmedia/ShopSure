import { z } from "zod";
import { audit } from "./commerce.js";
import { HttpError } from "./identity.js";
import { lockPilotOrder } from "./pilot-fulfilment.js";
import { withPilotRetailer } from "./pilot-retailer.js";

const projection = "id, items, ready";

export function recordPilotStudioOrder(db, id, retailerId, items) {
  const fulfilmentItems = items.map(({ name, size, colour, quantity }) => ({
    name,
    size,
    ...(colour && { colour }),
    quantity,
  }));
  return db.query(
    "insert into shopsure.pilot_studio_orders(id,retailer_id,items) values($1,$2,$3)",
    [id, retailerId, JSON.stringify(fulfilmentItems)],
  );
}

export function listPilotStudioOrders(pool, actor) {
  return withPilotRetailer(pool, actor, async (db, retailerId) => {
    const { rows } = await db.query(
      `select ${projection} from shopsure.pilot_studio_orders
       where retailer_id=$1 and not closed
       order by ready,id limit 100`,
      [retailerId],
    );
    return rows;
  });
}

export const studioOrderPage = z.object({
  stage: z.enum(["open", "ready", "completed", "canceled"]).default("open"),
  reference: z
    .string()
    .trim()
    .max(36)
    .regex(/^[a-fA-F0-9-]*$/)
    .default(""),
  direction: z.enum(["asc", "desc"]).default("desc"),
  after: z.uuid().optional(),
});
const orderPageSize = 16;

export function listStudioOrderHistory(
  pool,
  actor,
  { stage, reference, direction, after },
) {
  const operator = direction === "asc" ? ">" : "<";
  return withPilotRetailer(pool, actor, async (db, retailerId) => {
    const {
      rows: [result],
    } = await db.query(
      `with scoped as materialized (
        select id,ready,closed,created_at,status,method,subtotal_minor,items
        from shopsure.retailer_studio_order_history where retailer_id=$1
      ), matching as materialized (
        select * from scoped where id::text like lower($3)||'%'
        and case $2
          when 'ready' then not closed and ready
          when 'completed' then status in ('pilot_released','pilot_delivered')
          when 'canceled' then status='pilot_canceled'
          else status not in ('pilot_released','pilot_delivered','pilot_canceled')
        end
      ), cursor_row as (select created_at,id from matching where id=$4),
      page as (
        select * from matching
        where $4::uuid is null or (created_at,id) ${operator} (select created_at,id from cursor_row)
        order by created_at ${direction},id ${direction} limit $5
      )
      select ($4::uuid is null or exists(select 1 from cursor_row)) as valid_cursor,
        (select count(*)::int from matching) as total,
        (select count(*)::int from scoped where status not in ('pilot_released','pilot_delivered','pilot_canceled')) as open,
        (select coalesce(json_agg(page order by created_at ${direction},id ${direction}),'[]') from page) as orders`,
      [retailerId, stage, reference, after ?? null, orderPageSize + 1],
    );
    if (!result.valid_cursor) throw new HttpError(409, "studio_orders_changed");
    const orders = result.orders.slice(0, orderPageSize);
    return {
      orders,
      total: result.total,
      open: result.open,
      next: result.orders.length > orderPageSize ? orders.at(-1).id : null,
    };
  });
}

export function listStudioSales(pool, actor, days, includeCommission = false) {
  return withPilotRetailer(pool, actor, async (db, retailerId) => {
    const { rows } = await db.query(
      `select to_char(created_at at time zone 'Africa/Harare', 'YYYY-MM-DD') as day,
              count(*)::int as orders, sum(total_minor)::text as gross_minor
              ${includeCommission ? ", sum(commission_minor)::text as commission_minor" : ""}
       from shopsure.orders
       where retailer_id=$1 and status in ('paid','packed','ready_for_pickup','released')
         and created_at >= (((now() at time zone 'Africa/Harare')::date - ($2::int - 1))::timestamp at time zone 'Africa/Harare')
         and created_at <= now()
       group by day order by day desc`,
      [retailerId, days],
    );
    if (!includeCommission) return { days: rows };
    const {
      rows: [policy],
    } = await db.query(
      "select coalesce(commission_override_bps,1500) as current_bps from shopsure.retailers where id=$1",
      [retailerId],
    );
    return { days: rows, commission: policy };
  });
}

export function markPilotStudioOrderReady(pool, actor, id) {
  return withPilotRetailer(pool, actor, async (db, retailerId) => {
    await lockPilotOrder(db, id);
    const {
      rows: [order],
    } = await db.query(
      `select ${projection}, closed from shopsure.pilot_studio_orders
       where id=$1 and retailer_id=$2`,
      [id, retailerId],
    );
    if (!order) throw new HttpError(404, "order_not_found");
    if (order.closed)
      throw new HttpError(409, "pilot_order_transition_conflict");
    if (order.ready) return { id, items: order.items, ready: true };
    const {
      rows: [ready],
    } = await db.query(
      `update shopsure.pilot_studio_orders set ready=true
       where id=$1 and retailer_id=$2 and not ready and not closed
       returning ${projection}`,
      [id, retailerId],
    );
    if (!ready) throw new HttpError(409, "pilot_order_transition_conflict");
    await audit(db, actor.userId, "pilot_order_studio_ready", id);
    return ready;
  });
}
