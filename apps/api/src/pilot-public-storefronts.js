import { z } from "zod";
import { audit, customerPriceMinorSql } from "./commerce.js";
import { HttpError } from "./identity.js";
import { withPilotRetailer } from "./pilot-retailer.js";

const publication = z.strictObject({
  revision: z.uuid(),
  published: z.boolean(),
});

function containsContactDetails(value) {
  const text = value.normalize("NFKC");
  return /(?:https?:\/\/|www\.|\S+@\S+|(?:\d[\s().+-]*){7,})/i.test(text);
}

export async function publicStoreForProduct(pool, productId) {
  const {
    rows: [store],
  } = await pool.query(
    `select p.retailer_id as id, r.display_name as name
     from shopsure.products p join shopsure.retailer_storefronts storefront on storefront.retailer_id=p.retailer_id
     join shopsure.retailers r on r.id=p.retailer_id
     where p.id=$1 and p.active and p.pilot_catalogue and not r.pilot_suspended`,
    [productId],
  );
  return store;
}

export function registerPilotPublicStorefronts(
  app,
  { pool, identity, json, validated },
) {
  app.get("/api/catalogue/stores/:id", async (c) => {
    c.header("Cache-Control", "no-store");
    const id = validated(z.uuid(), c.req.param("id"));
    const {
      rows: [store],
    } = await pool.query(
      `select r.id, r.display_name as name, storefront.description, storefront.collections,
          coalesce(items.products, '[]'::jsonb) as products
       from shopsure.retailer_storefronts storefront
       join shopsure.retailers r on r.id=storefront.retailer_id
       left join lateral (
         select jsonb_agg(x order by x.id) as products from (
           select p.id,p.name,p.image_key,${customerPriceMinorSql} as price_minor,
             coalesce((
               select jsonb_agg(jsonb_build_object('id',v.id,'size',v.size,'colour',v.colour,'inStock',v.stock>0)
                 order by v.size,v.colour,v.id)
               from shopsure.variants v
               where v.product_id=p.id and (not p.requires_size or nullif(trim(v.size),'') is not null)
             ), '[]'::jsonb) as variants
           from shopsure.products p
           where p.retailer_id=r.id and p.active and p.pilot_catalogue
           order by p.id limit 50
         ) x
       ) items on true
       where r.id=$1 and not r.pilot_suspended`,
      [id],
    );
    if (!store) throw new HttpError(404, "storefront_not_found");
    const products = new Set(store.products.map(({ id }) => id));
    return c.json({
      ...store,
      collections: store.collections
        .map(({ id, name, product_ids }) => ({
          id,
          name,
          product_ids: product_ids.filter((id) => products.has(id)),
        }))
        .filter(({ product_ids }) => product_ids.length),
    });
  });

  app.put("/api/retailer/studio/store/publication", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await identity(c, ["customer", "retailer"]);
    const input = await json(c, publication);
    return c.json(
      await withPilotRetailer(pool, actor, async (db, retailerId) => {
        const {
          rows: [draft],
        } = await db.query(
          `select description, collections from shopsure.retailer_store_settings
         where retailer_id=$1 and revision=$2 for update`,
          [retailerId, input.revision],
        );
        if (!draft) throw new HttpError(409, "store_settings_changed");
        if (input.published) {
          if (
            [
              draft.description,
              ...draft.collections.map(({ name }) => name),
            ].some(containsContactDetails)
          )
            throw new HttpError(422, "storefront_contact_details");

          await db.query(
            `insert into shopsure.retailer_storefronts(retailer_id,settings_revision,description,collections)
           values($1,$2,$3,$4)
           on conflict(retailer_id) do update set settings_revision=excluded.settings_revision,
             description=excluded.description,collections=excluded.collections`,
            [
              retailerId,
              input.revision,
              draft.description,
              JSON.stringify(draft.collections),
            ],
          );
        } else {
          await db.query(
            "delete from shopsure.retailer_storefronts where retailer_id=$1",
            [retailerId],
          );
        }
        await audit(
          db,
          actor.userId,
          input.published
            ? "retailer_storefront_published"
            : "retailer_storefront_unpublished",
          retailerId,
        );
        return {
          retailer_id: retailerId,
          published_revision: input.published ? input.revision : null,
        };
      }),
    );
  });
}
