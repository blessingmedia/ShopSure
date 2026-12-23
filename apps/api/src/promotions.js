import { z } from "zod";
import { withPilotRetailer } from "./pilot-retailer.js";
import { HttpError } from "./identity.js";
import {
  customerPriceMinorSql,
  regularPriceSql,
  discountedPriceSql,
  promotionFields,
} from "./commerce.js";

const percent = z.number().int().min(0).max(90);
export const promotionInput = z.discriminatedUnion("scope", [
  z.strictObject({ scope: z.literal("all"), percent }),
  z.strictObject({
    scope: z.literal("selected"),
    percent,
    product_ids: z
      .array(z.uuid().toLowerCase())
      .min(1)
      .max(300)
      .refine((ids) => new Set(ids).size === ids.length),
  }),
]);

const owned = `p.retailer_id=$1 and p.active and p.pilot_catalogue and not p.pilot_blocked and p.pilot_review_state='published'`;
export function registerPromotions(app, { pool, identity, json, invalidate }) {
  const path = "/api/retailer/promotions";
  async function scoped(c, run) {
    c.header("Cache-Control", "private, no-store");
    const actor = await identity(c, ["customer", "retailer"]);
    return withPilotRetailer(pool, actor, async (db, retailer) => {
      const feature = await db.query(
        `select 1 from pg_catalog.pg_attribute where attrelid='shopsure.products'::regclass and attname='pilot_discount_percent' and not attisdropped`,
      );
      if (!feature.rowCount) throw new HttpError(503, "promotions_unavailable");
      return run(db, retailer, actor.userId);
    });
  }
  app.get(path, async (c) =>
    c.json(
      await scoped(c, async (db, retailer) => {
        const { rows } = await db.query(
          `select p.id,p.name,${customerPriceMinorSql} as price_minor,${promotionFields}
     from shopsure.products p where ${owned} order by lower(p.name),p.id`,
          [retailer],
        );
        return { products: rows };
      }),
    ),
  );
  app.put(path, async (c) => {
    const input = await json(c, promotionInput);
    const result = await scoped(c, async (db, retailer, actor) => {
      // Lock in product ID order before checking ownership, rounding and writing.
      const ids = input.product_ids ?? null;
      const { rows } = await db.query(
        `select p.id,
       ${discountedPriceSql("$3::int")} between 1 and ${regularPriceSql}-1 as valid
       from shopsure.products p where ${owned} and ($2::uuid[] is null or p.id=any($2))
       order by p.id for update`,
        [retailer, ids, input.percent],
      );
      if (!rows.length || (ids && rows.length !== ids.length))
        throw new HttpError(409, "promotion_products_changed");
      if (input.percent && rows.some((row) => !row.valid))
        throw new HttpError(409, "promotion_amount_too_small");
      // Replaying the same setting does not compound the discount or duplicate its audit.
      await db.query(
        `with changed as (
       update shopsure.products p set pilot_discount_percent=$3::smallint
       where ${owned} and p.id=any($2::uuid[]) and p.pilot_discount_percent is distinct from $3::smallint
       returning p.id
     ) insert into shopsure.audit(actor_id,action,subject_id)
       select $4,$5,id::text from changed`,
        [
          retailer,
          rows.map((row) => row.id),
          input.percent || null,
          actor,
          "pilot_product_discount_" + input.percent,
        ],
      );
      return { updated: rows.length, percent: input.percent };
    });
    invalidate();
    return c.json(result);
  });
}
