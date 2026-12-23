import { createHash } from "node:crypto";
import { z } from "zod";
import { withPilotRetailer } from "./pilot-retailer.js";
import { HttpError } from "./identity.js";
import { customerPriceMinorSql, promotionFields } from "./commerce.js";

const maxSelection = 300;
const percent = z.number().int().min(0).max(90);
// Old app versions must refresh and upgrade before changing a live price.
const revision = z
  .string()
  .regex(/^[a-f0-9]{64}$/)
  .optional();
export const promotionInput = z.discriminatedUnion("scope", [
  z.strictObject({ scope: z.literal("all"), percent, revision }),
  z.strictObject({
    scope: z.literal("selected"),
    revision,
    percent,
    product_ids: z
      .array(z.uuid().toLowerCase())
      .min(1)
      .max(maxSelection)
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
  // The Studio product quota bounds this list. One statement fixes the set for
  // "all", and a later publication cannot enter the update via a second query.
  async function snapshot(db, retailer, lock = false) {
    const { rows } = await db.query(
      `select p.id,p.name,p.xmin::text as version,${customerPriceMinorSql} as price_minor,${promotionFields}
       from shopsure.products p where ${owned} order by p.id ${lock ? "for update" : ""}`,
      [retailer],
    );
    const digest = createHash("sha256").update(retailer);
    for (const row of rows) digest.update(JSON.stringify(row));
    return { revision: digest.digest("hex"), rows };
  }
  app.get(path, async (c) =>
    c.json(
      await scoped(c, async (db, retailer) => {
        const { rows, revision } = await snapshot(db, retailer);
        const products = rows
          .map(({ version, ...product }) => product)
          .sort((a, b) => a.name.localeCompare(b.name));
        return { products, revision, max_selection: maxSelection };
      }),
    ),
  );
  app.put(path, async (c) => {
    const input = await json(c, promotionInput);
    const result = await scoped(c, async (db, retailer, actor) => {
      if (!input.revision)
        throw new HttpError(409, "promotion_refresh_required");
      const current = await snapshot(db, retailer, true);
      if (input.revision !== current.revision)
        throw new HttpError(409, "promotion_products_changed");
      const ids = input.product_ids ? new Set(input.product_ids) : null;
      const rows = ids
        ? current.rows.filter((row) => ids.has(row.id))
        : current.rows;
      if (!rows.length || (ids && rows.length !== ids.size))
        throw new HttpError(409, "promotion_products_changed");
      if (
        input.percent &&
        rows.some((row) => {
          const regular = row.previous_minor ?? row.price_minor;
          const next = Math.floor((regular * (100 - input.percent) + 50) / 100);
          return next < 1 || next >= regular;
        })
      )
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
