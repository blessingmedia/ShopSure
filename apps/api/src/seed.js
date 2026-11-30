import { readConfig } from "./config.js";
import { openDatabase, transaction } from "./db.js";

if (process.env.SHOPSURE_DEMO_SEED !== "true")
  throw new Error("Explicit demo seed approval is required");
const config = readConfig();
if (config.NODE_ENV === "production")
  throw new Error("Demo seeds are disabled in production");
const pool = openDatabase(config);
try {
  await transaction(pool, async (db) => {
    await db.query(`insert into shopsure.pickup_sites(id,name)
      values('d0000000-0000-4000-8000-000000000005','ShopSure demo pickup site') on conflict do nothing;
      insert into shopsure.retailers(id,display_name)
      values('d0000000-0000-4000-8000-000000000001','ShopSure demo retailer') on conflict do nothing;
      update shopsure.retailers set pickup_site_id='d0000000-0000-4000-8000-000000000005'
        where id='d0000000-0000-4000-8000-000000000001' and pickup_site_id is null;
      insert into shopsure.products(id,retailer_id,name,requires_size,active,base_minor,markup_minor)
      values('d0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000001','Demo cotton tee',true,true,100,25)
      on conflict do nothing;
      insert into shopsure.variants(id,product_id,size,stock)
      values('d0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000002','M',20),
      ('d0000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000002','L',20)
      on conflict do nothing`);
  });
  console.log(JSON.stringify({ event: "demo_seed_complete" }));
} catch {
  console.error(JSON.stringify({ event: "demo_seed_failed" }));
  process.exitCode = 1;
} finally {
  await pool.end();
}
