export async function overviewMetrics(pool) {
  const {
    rows: [metrics],
  } = await pool.query(`
    select statement_timestamp() as "refreshedAt",
      (select count(*)::int from shopsure.retailers) as retailers,
      (select count(*)::int from shopsure.pickup_sites) as "pickupCentres",
      (select count(*)::int from shopsure.products) as products,
      (select count(*)::int from shopsure.products where active) as "publishedProducts",
      (select count(*)::int from shopsure.variants) as variants,
      (select count(*)::int from shopsure.variants where stock = 0) as "outOfStockVariants",
      (select count(*)::int from shopsure.orders) as "realOrders",
      (select count(*)::int from shopsure.audit) as "auditEvents",
      (select json_build_object(
        'queued', count(*) filter (where o.stage = 'queued' and c.order_id is null),
        'packed', count(*) filter (where o.stage = 'packed' and c.order_id is null),
        'readyForPickup', count(*) filter (where o.stage = 'ready_for_pickup' and c.order_id is null),
        'collected', count(c.order_id),
        'total', count(*)
      ) from shopsure.demo_orders o
        left join shopsure.demo_order_collections c on c.order_id = o.id) as "demoOrders"
  `);
  return metrics;
}
