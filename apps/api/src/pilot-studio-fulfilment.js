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
