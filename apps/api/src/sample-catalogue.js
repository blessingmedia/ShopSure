import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

const samplePredicate = `p.id::text ~ '^d3300000-0000-4000-8000-0000000000[0-9]{2}$'
  and p.name like 'Sample | %' and not p.active`;

export async function listSampleCatalogue(pool) {
  const { rows } = await pool.query(
    `select p.id,p.name,p.base_minor,p.markup_minor,r.display_name as retailer,
       (select json_agg(json_build_object('id',v.id,'size',v.size,'stock',v.stock) order by v.size,v.id)
        from shopsure.variants v where v.product_id=p.id) as variants
     from shopsure.products p join shopsure.retailers r on r.id=p.retailer_id
     where ${samplePredicate}
     order by p.name,p.id limit 100`,
  );
  return rows;
}

export function repriceSampleProduct(pool, actor, id, { baseMinor, expectedBaseMinor }) {
  return transaction(pool, async (db) => {
    const { rows: [current] } = await db.query(
      `select p.base_minor from shopsure.products p where p.id=$1 and ${samplePredicate} for update`, [id],
    );
    if (!current) throw new HttpError(404, "sample_product_not_found");
    if (current.base_minor === baseMinor) return { id, base_minor: baseMinor };
    if (current.base_minor !== expectedBaseMinor)
      throw new HttpError(409, "sample_product_price_changed");
    await db.query("update shopsure.products set base_minor=$2 where id=$1", [id,baseMinor]);
    await audit(db, actor, "sample_product_base_price_updated", id);
    return { id, base_minor: baseMinor };
  });
}

export function renameSampleProduct(pool, actor, id, { name, expectedName }) {
  const displayName = "Sample | " + name;
  return transaction(pool, async (db) => {
    const { rows: [current] } = await db.query(
      `select p.name from shopsure.products p where p.id=$1 and ${samplePredicate} for update`, [id],
    );
    if (!current) throw new HttpError(404, "sample_product_not_found");
    if (current.name === displayName) return { id, name: displayName };
    if (current.name !== expectedName)
      throw new HttpError(409, "sample_product_name_changed");
    await db.query("update shopsure.products set name=$2 where id=$1", [id,displayName]);
    await audit(db, actor, "sample_product_renamed", id);
    return { id, name: displayName };
  });
}
