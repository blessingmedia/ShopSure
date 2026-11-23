import { randomUUID } from "node:crypto";
import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

export async function listDemoOrders(pool) {
  const { rows } = await pool.query(
    `select o.id,o.stage,o.product_name,o.size,o.quantity,o.unit_minor,o.created_at,
        r.display_name as retailer,s.name as pickup_site
      from shopsure.demo_orders o join shopsure.retailers r on r.id=o.retailer_id
      join shopsure.pickup_sites s on s.id=o.pickup_site_id
      order by o.created_at desc,o.id desc limit 100`,
  );
  return rows;
}

export function createDemoOrder(pool, actor, { key, variantId, quantity }) {
  key = key.toLowerCase();
  variantId = variantId.toLowerCase();
  return transaction(pool, async (db) => {
    await db.query("select pg_advisory_xact_lock(291437817,hashtext($1))", [key]);
    const { rows: [prior] } = await db.query(
      "select id,stage,variant_id,quantity from shopsure.demo_orders where request_key=$1",
      [key],
    );
    if (prior) {
      if (prior.variant_id !== variantId || prior.quantity !== quantity)
        throw new HttpError(409, "demo_order_key_conflict");
      return { id: prior.id, stage: prior.stage, created: false };
    }
    const { rows: [item] } = await db.query(
      `select v.stock,v.size,p.name,p.base_minor+p.markup_minor as unit_minor,
          p.retailer_id,r.pickup_site_id
        from shopsure.variants v join shopsure.products p on p.id=v.product_id
        join shopsure.retailers r on r.id=p.retailer_id
        where v.id=$1
          and v.id::text ~ '^d3400000-0000-4000-8000-000000000[0-9]{3}$'
          and p.id::text ~ '^d3300000-0000-4000-8000-0000000000[0-9]{2}$'
          and p.name like 'Sample | %' and not p.active and r.pickup_site_id is not null
        for update of v for share of p,r`,
      [variantId],
    );
    if (!item || item.stock < quantity)
      throw new HttpError(409, "demo_stock_unavailable");
    const id = randomUUID();
    await db.query(
      `insert into shopsure.demo_orders
        (id,request_key,variant_id,retailer_id,pickup_site_id,product_name,size,quantity,unit_minor)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id,key,variantId,item.retailer_id,item.pickup_site_id,item.name,item.size,quantity,item.unit_minor],
    );
    await db.query("update shopsure.variants set stock=stock-$2 where id=$1", [variantId,quantity]);
    await audit(db, actor, "demo_order_created", id);
    return { id, stage: "queued", created: true };
  });
}

const stages = {
  pack: ["queued", "packed"],
  ready: ["packed", "ready_for_pickup"],
};

export function advanceDemoOrder(pool, actor, id, action) {
  const [from,to] = stages[action];
  return transaction(pool, async (db) => {
    const { rows: [order] } = await db.query(
      "select stage from shopsure.demo_orders where id=$1 for update",
      [id],
    );
    if (!order) throw new HttpError(404, "demo_order_not_found");
    if (order.stage === to) return { id, stage: to };
    if (order.stage !== from) throw new HttpError(409, "demo_order_stage_conflict");
    await db.query("update shopsure.demo_orders set stage=$2 where id=$1", [id,to]);
    await audit(db, actor, `demo_order_${to}`, id);
    return { id, stage: to };
  });
}
