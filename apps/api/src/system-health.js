export async function readSystemHealth({
  pool,
  storage,
  revision,
  requests,
  search,
  exchangeRates,
}) {
  const started = performance.now();
  const database = await pool
    .query(
      `
    select current_setting('server_version') as version,
      pg_database_size(current_database()) as bytes,
      (select max(name) from shopsure_migrations.applied) as migration,
      (select count(*)::int from shopsure.variants where stock = 0) as "outOfStockVariants",
      (select count(*)::int from shopsure.demo_orders o
       where o.created_at < statement_timestamp() - interval '48 hours'
         and not exists (select 1 from shopsure.demo_order_collections c where c.order_id = o.id)
      ) as "olderOpenDemoOrders"
  `,
    )
    .then(
      ({ rows: [row] }) => ({
        ...row,
        latencyMs: Math.round(performance.now() - started),
      }),
      () => null,
    );
  const uploadsAvailable = await storage.ready().then(
    () => true,
    () => false,
  );
  return {
    checkedAt: new Date().toISOString(),
    ready: Boolean(database && uploadsAvailable),
    revision: revision ?? null,
    database,
    uploadsAvailable,
    pool: {
      total: pool.totalCount,
      idle: pool.idleCount,
      waiting: pool.waitingCount,
    },
    requests: { ...requests },
    processMemoryRss: process.memoryUsage.rss(),
    search,
    ...(exchangeRates && { exchangeRates: await exchangeRates() }),
  };
}
