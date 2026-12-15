import { readConfig } from "./config.js";
import { openDatabase } from "./db.js";
import { advanceDemoOrder, createDemoOrder } from "./demo-orders.js";

if (process.env.SHOPSURE_DEMO_SEED !== "true")
  throw new Error("Explicit demo seed approval is required");
const config = readConfig();
if (config.NODE_ENV === "production")
  throw new Error("Demo seeds are disabled in production");
if (config.PAYNOW_MODE !== "disabled")
  throw new Error("Demo order seed requires provider processing disabled");
const pool = openDatabase(config);
try {
  const {
    rows: [target],
  } = await pool.query(
    "select current_database() as name,pg_is_in_recovery() as replica",
  );
  if (target.name !== "shopsure_demo_orders_test" || target.replica)
    throw new Error("Unexpected database target");
  let created = 0;
  for (let number = 1; number <= 12; number++) {
    const order = await createDemoOrder(pool, null, {
      key: `d3500000-0000-4000-8000-${String(number).padStart(12, "0")}`,
      variantId: `d3400000-0000-4000-8000-${String(number * 10 + (number === 10 ? 2 : 1)).padStart(12, "0")}`,
      quantity: 1 + (number % 2),
    });
    if (!order.created) continue;
    created++;
    if (number % 3 !== 0) await advanceDemoOrder(pool, null, order.id, "pack");
    if (number % 3 === 2) await advanceDemoOrder(pool, null, order.id, "ready");
  }
  console.log(JSON.stringify({ event: "demo_orders_seeded", created }));
} catch {
  console.error(JSON.stringify({ event: "demo_orders_seed_failed" }));
  process.exitCode = 1;
} finally {
  await pool.end();
}
