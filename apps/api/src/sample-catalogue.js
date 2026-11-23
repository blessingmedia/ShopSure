import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

export const sampleProduct = `(p.sample_created or p.id::text ~ '^d3300000-0000-4000-8000-0000000000[0-9]{2}$')
  and p.name like 'Sample | %' and not p.active and p.sample_archived_at is null`;
const sampleRetailer = `r.id::text ~ '^d3200000-0000-4000-8000-00000000000[1-3]$'
  and r.display_name like 'Sample | %'`;

export async function listSampleCatalogue(pool) {
  const { rows } = await pool.query(
    `select p.id,p.name,p.requires_size,p.sample_created,p.base_minor,p.markup_minor,r.display_name as retailer,
       (select json_agg(json_build_object('id',v.id,'size',v.size,'stock',v.stock,'sku',v.sample_sku,
           'option_size',v.sample_size,'colour',v.sample_colour,'base_minor',v.sample_base_minor,
           'revision',v.sample_revision) order by v.size,v.id)
        from shopsure.variants v where v.product_id=p.id) as variants
     from shopsure.products p join shopsure.retailers r on r.id=p.retailer_id
     where ${sampleProduct}
     order by p.sample_created desc,p.name,p.id`,
  );
  return rows;
}

export async function listSampleRetailers(pool) {
  const { rows } = await pool.query(
    `select r.id,r.display_name from shopsure.retailers r where ${sampleRetailer} order by r.display_name,r.id`,
  );
  return rows;
}

export function createSampleProduct(pool, actor, { id, retailerId, name, requiresSize, baseMinor }) {
  const displayName = "Sample | " + name;
  return transaction(pool, async (db) => {
    const inserted = await db.query(
      `insert into shopsure.products (id,retailer_id,name,requires_size,base_minor,markup_minor,sample_created)
       select $1,r.id,$3,$4,$5,0,true from shopsure.retailers r where r.id=$2 and ${sampleRetailer}
       on conflict (id) do nothing`, [id,retailerId,displayName,requiresSize,baseMinor],
    );
    if (inserted.rowCount) {
      await audit(db, actor, "sample_product_created", id);
      return { id, created: true };
    }
    const { rows: [current] } = await db.query(
      `select p.name,p.retailer_id,p.requires_size,p.base_minor,p.sample_created
       from shopsure.products p where p.id=$1 and ${sampleProduct}`, [id],
    );
    if (!current) throw new HttpError(409, "sample_product_create_conflict");
    if (!current.sample_created || current.name !== displayName ||
        current.retailer_id !== retailerId.toLowerCase() ||
        current.requires_size !== requiresSize || current.base_minor !== baseMinor)
      throw new HttpError(409, "sample_product_create_conflict");
    return { id, created: false };
  });
}

export function repriceSampleProduct(pool, actor, id, { baseMinor, expectedBaseMinor }) {
  return transaction(pool, async (db) => {
    const { rows: [current] } = await db.query(
      `select p.base_minor from shopsure.products p where p.id=$1 and ${sampleProduct} for update`, [id],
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
      `select p.name from shopsure.products p where p.id=$1 and ${sampleProduct} for update`, [id],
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

export function archiveSampleProduct(pool, actor, id) {
  return transaction(pool, async (db) => {
    const { rows: [product] } = await db.query(
      `select p.sample_archived_at from shopsure.products p
       where p.id=$1 and p.sample_created and not p.active and p.name like 'Sample | %' for update`, [id],
    );
    if (!product) throw new HttpError(409, "sample_product_archive_ineligible");
    if (product.sample_archived_at) return { id };
    const history = await db.query(
      `select 1 from shopsure.variants v
       where v.product_id=$1 and (
         exists (select 1 from shopsure.demo_orders o where o.variant_id=v.id)
         or exists (select 1 from shopsure.order_items o where o.variant_id=v.id)
       ) limit 1`, [id],
    );
    if (history.rowCount) throw new HttpError(409, "sample_product_archive_ineligible");
    await db.query("update shopsure.products set sample_archived_at=clock_timestamp() where id=$1", [id]);
    await audit(db, actor, "sample_product_archived", id);
    return { id };
  });
}

export async function saveSampleVariant(pool, actor, productId, id, input) {
  const { sku, size, colour, baseMinor, expectedRevision } = input;
  const option = size ? `${size} / ${colour}` : colour;
  try {
    return await transaction(pool, async (db) => {
      const { rows: [product] } = await db.query(
        `select p.requires_size from shopsure.products p where p.id=$1 and ${sampleProduct} for share`, [productId],
      );
      if (!product) throw new HttpError(404, "sample_product_not_found");
      if (product.requires_size !== (size !== null))
        throw new HttpError(400, "sample_variant_size_invalid");
      await db.query("select pg_advisory_xact_lock(291437819,hashtext($1))", [id]);
      const fields = [option,sku,size,colour,baseMinor];
      const { rows: [current] } = await db.query(
        `select product_id,sample_sku,sample_size,sample_colour,sample_base_minor,sample_revision
         from shopsure.variants where id=$1 for update`, [id],
      );
      if (!current) {
        if (expectedRevision !== null) throw new HttpError(404,"sample_variant_not_found");
        await db.query(
          `insert into shopsure.variants
           (id,product_id,size,sample_sku,sample_size,sample_colour,sample_base_minor,stock,sample_revision)
           values ($1,$2,$3,$4,$5,$6,$7,0,1)`, [id,productId,...fields],
        );
        await audit(db, actor, "sample_variant_created", id);
        return { id, revision: 1, created: true };
      }
      if (current.product_id !== productId.toLowerCase())
        throw new HttpError(404,"sample_variant_not_found");
      if (current.sample_sku === sku && current.sample_size === size &&
          current.sample_colour === colour && current.sample_base_minor === baseMinor)
        return { id, revision: current.sample_revision, created: false };
      if (current.sample_revision !== expectedRevision)
        throw new HttpError(409,"sample_variant_changed");
      const { rows: [updated] } = await db.query(
        `update shopsure.variants
         set size=$2,sample_sku=$3,sample_size=$4,sample_colour=$5,sample_base_minor=$6,sample_revision=sample_revision+1
         where id=$1 returning sample_revision`, [id,...fields],
      );
      await audit(db, actor, "sample_variant_updated", id);
      return { id, revision: updated.sample_revision, created: false };
    });
  } catch (error) {
    if (error.code === "23505") throw new HttpError(409,"sample_variant_duplicate");
    throw error;
  }
}
