import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

const samplePredicate = `p.id::text ~ '^d3300000-0000-4000-8000-0000000000[0-9]{2}$'
  and p.name like 'Sample | %' and not p.active`;

export async function listSampleCatalogue(pool) {
  const { rows } = await pool.query(
    `select p.id,p.name,p.base_minor,p.markup_minor,r.display_name as retailer,
       (select json_agg(json_build_object('id',v.id,'size',v.size,'stock',v.stock,'stockVersion',v.xmin::text) order by v.size,v.id)
        from shopsure.variants v where v.product_id=p.id) as variants
     from shopsure.products p join shopsure.retailers r on r.id=p.retailer_id
     where ${samplePredicate}
     order by p.name,p.id limit 100`,
  );
  return rows;
}

export function repriceSampleProduct(
  pool,
  actor,
  id,
  { baseMinor, expectedBaseMinor },
) {
  return transaction(pool, async (db) => {
    const {
      rows: [current],
    } = await db.query(
      `select p.base_minor from shopsure.products p where p.id=$1 and ${samplePredicate} for update`,
      [id],
    );
    if (!current) throw new HttpError(404, "sample_product_not_found");
    if (current.base_minor === baseMinor) return { id, base_minor: baseMinor };
    if (current.base_minor !== expectedBaseMinor)
      throw new HttpError(409, "sample_product_price_changed");
    await db.query("update shopsure.products set base_minor=$2 where id=$1", [
      id,
      baseMinor,
    ]);
    await audit(db, actor, "sample_product_base_price_updated", id);
    return { id, base_minor: baseMinor };
  });
}

export function renameSampleProduct(pool, actor, id, { name, expectedName }) {
  const displayName = "Sample | " + name;
  return transaction(pool, async (db) => {
    const {
      rows: [current],
    } = await db.query(
      `select p.name from shopsure.products p where p.id=$1 and ${samplePredicate} for update`,
      [id],
    );
    if (!current) throw new HttpError(404, "sample_product_not_found");
    if (current.name === displayName) return { id, name: displayName };
    if (current.name !== expectedName)
      throw new HttpError(409, "sample_product_name_changed");
    await db.query("update shopsure.products set name=$2 where id=$1", [
      id,
      displayName,
    ]);
    await audit(db, actor, "sample_product_renamed", id);
    return { id, name: displayName };
  });
}

export const stockReasons = ["recount", "delivery", "damage"];

export function adjustSampleStock(
  pool,
  actor,
  productId,
  variantId,
  { stock, expectedVersion, reason },
) {
  return transaction(pool, async (db) => {
    const {
      rows: [current],
    } = await db.query(
      `select v.id, v.stock, v.xmin::text as "stockVersion"
       from shopsure.variants v join shopsure.products p on p.id=v.product_id
       where p.id=$1 and v.id=$2 and ${samplePredicate}
       for update of v for share of p`,
      [productId, variantId],
    );
    if (!current) throw new HttpError(404, "sample_variant_not_found");
    if (current.stockVersion !== expectedVersion)
      throw new HttpError(409, "sample_variant_stock_changed");
    if (current.stock === stock) return current;

    const {
      rows: [updated],
    } = await db.query(
      'update shopsure.variants set stock=$2 where id=$1 returning id, stock, xmin::text as "stockVersion"',
      [variantId, stock],
    );
    await audit(db, actor, "sample_variant_stock_" + reason, variantId);
    return updated;
  });
}
