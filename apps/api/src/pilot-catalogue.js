import {
  classificationFields,
  registerClassifications,
  resolveClassification,
  term,
} from "./classification.js";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import sharp from "sharp";
import {
  listingCategories,
  minimumListingPhotos,
} from "../../../packages/core/studio/domain.js";
import { registerPromotions } from "./promotions.js";
import { audit, customerPriceMinorSql, promotionFields } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";
import { requirePilotRetailer, withPilotRetailer } from "./pilot-retailer.js";
import { processImage } from "./storage.js";
import { productBackgrounds } from "./product-photo-background.js";

const cataloguePageInput = z.object({
  q: z.string().trim().max(120).default(""),
  filter: z
    .enum([
      "all",
      "published",
      "draft",
      "low_stock",
      "pending_review",
      "changes_requested",
      "rejected",
      "withdrawn",
    ])
    .default("all"),
  sort: z.enum(["name", "price", "stock"]).default("name"),
  direction: z.enum(["asc", "desc"]).default("asc"),
  after: z.uuid().optional(),
});
const cataloguePageSize = 24;
const catalogueSort = { name: "sort_name", price: "price", stock: "stock" };

const stock = z.number().int().min(0).max(100000);
const legacyProductLimit = 50;
const photoStorageLimit = 128 * 1024 * 1024;

function lockStudioQuota(db, retailerId) {
  return db.query("select pg_advisory_xact_lock(208, hashtext($1))", [
    retailerId,
  ]);
}
const name = (max) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}]+$/u);
const baseMinor = z.number().int().min(1).max(1000000);
const maximumVariants = 128;
const sizeGuide = z
  .array(z.strictObject({ size: name(40), measurements: name(120) }))
  .max(16)
  .refine(
    (rows) =>
      new Set(rows.map(({ size }) => size.toLowerCase())).size === rows.length,
  );

function verifyGuide(rows, variants) {
  const sizes = new Set(variants.map(({ size }) => size?.toLowerCase()));
  if (rows.some(({ size }) => !sizes.has(size.toLowerCase())))
    throw new HttpError(400, "size_guide_unknown_size");
}
const details = {
  category: z.enum(listingCategories),
  description: z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .refine((value) => !/\p{Cc}/u.test(value.replaceAll("\n", ""))),
};
const detailsUpdate = z.strictObject({
  ...details,
  name: name(120),
  base_minor: baseMinor,
  expected_revision: z.uuid().nullable(),
  size_guide: sizeGuide.optional(),
});
function uniqueOptions(variants) {
  const pairs = variants.map(({ size, colour }) =>
    JSON.stringify([
      size?.toLowerCase() ?? null,
      colour?.toLowerCase() ?? null,
    ]),
  );
  return new Set(pairs).size === pairs.length;
}
const product = z
  .strictObject({
    name: name(120),
    base_minor: baseMinor,
    variants: z
      .array(
        z.strictObject({
          size: name(40).nullable(),
          colour: name(40).nullable().optional(),
          stock,
        }),
      )
      .min(1)
      .max(maximumVariants),
  })
  .refine(({ variants }) => {
    const sized = variants[0]?.size != null;
    return (
      uniqueOptions(variants) &&
      variants.every(({ size }) => (size !== null) === sized)
    );
  });
export const productWithDetails = product.safeExtend({
  description: details.description.optional(),
  category: details.category.optional(),
  size_guide: sizeGuide.optional(),
});
const gallery = z
  .strictObject({
    keys: z.array(z.uuid()).max(6),
    expected_keys: z.array(z.uuid()).max(6),
  })
  .refine(({ keys }) => new Set(keys).size === keys.length);
const publication = z.strictObject({ active: z.boolean() });
const moderation = z.strictObject({
  blocked: z.boolean(),
  expected_active: z.boolean(),
});
const stockChange = z.strictObject({ stock, expected_stock: stock });
const variantOptions = z
  .strictObject({
    id: z.uuid().optional(),
    size: name(40).nullable(),
    colour: name(40).nullable(),
    initial_stock: stock.optional(),
    expected_revision: z.uuid().nullable(),
  })
  .refine(({ id, initial_stock }) =>
    id ? initial_stock === undefined : initial_stock !== undefined,
  );
const reason = z.string().trim().min(1).max(500);
const reviewDecision = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("approve"), expected_revision: z.uuid() }),
  z.strictObject({
    action: z.literal("request_changes"),
    expected_revision: z.uuid(),
    reason,
  }),
  z.strictObject({
    action: z.literal("reject"),
    expected_revision: z.uuid(),
    reason,
  }),
]);
const reviewFields = `p.pilot_review_state as review_state,
  p.pilot_review_revision as review_revision, p.pilot_review_reason as review_reason`;

function auditReview(db, actor, action, id, revision, reason = null) {
  return db.query(
    `insert into shopsure.audit(actor_id,action,subject_id,pilot_review_revision,pilot_review_reason)
     values($1,$2,$3,$4,$5)`,
    [actor, action, id, revision, reason],
  );
}

async function listingEvidence(db, record) {
  const { rows: variants } = await db.query(
    "select id,size,colour,stock from shopsure.variants where product_id=$1 order by size,colour,id",
    [record.id],
  );
  const { rows: photos } = await pilotPhotoKeys(db, record.id);
  return { variants, photo_keys: photos.map(({ key }) => key) };
}

function validateSubmission(record, { variants, photo_keys }) {
  if (photo_keys.length < minimumListingPhotos)
    throw new HttpError(409, "product_needs_three_photos");
  if (
    !term.safeParse(record.pilot_category).success ||
    !details.description.safeParse(record.pilot_description).success
  )
    throw new HttpError(409, "product_needs_details");
  if (
    !product.safeParse({
      name: record.name,
      base_minor: record.base_minor,
      variants: variants.map(({ size, colour, stock }) => ({
        size,
        colour,
        stock,
      })),
    }).success
  )
    throw new HttpError(409, "product_needs_valid_variants_and_price");
  if (
    record.pilot_category === "Shoes" &&
    variants.some(({ size }) => size === null)
  )
    throw new HttpError(409, "product_needs_shoe_sizes");
}

export function pilotPhotoKeys(db, productId, publicOnly = false) {
  return db.query(
    `select g.key from shopsure.pilot_product_photos g join shopsure.products p on p.id=g.product_id
     where g.product_id=$1 and (not $2 or p.active) order by g.position`,
    [productId, publicOnly],
  );
}

export async function pilotPublicPhoto(db, key, variant) {
  const {
    rows: [photo],
  } = await db.query(
    `select case when $2='thumb' then g.thumb else g.main end as image
     from shopsure.pilot_product_photos g join shopsure.products p on p.id=g.product_id
     where g.key=$1 and p.active`,
    [key, variant],
  );
  return photo?.image;
}

export function registerPilotCatalogue(
  app,
  {
    pool,
    identity,
    json,
    validated,
    invalidate,
    trendsEnabled = false,
    studioDetails = false,
    taxonomy = false,
    catalogueReview = false,
    manualReview = false,
    readManualReview = async () => manualReview,
    notifyProductRemoval,
    productLimit = legacyProductLimit,
  },
) {
  const path = "/api/retailer/products";
  if (trendsEnabled && catalogueReview)
    registerPromotions(app, { pool, identity, json, invalidate });
  if (taxonomy)
    registerClassifications(app, {
      pool,
      identity,
      json,
      validated,
      invalidate,
    });
  async function ensureDraft(db, record) {
    if (record.active) throw new HttpError(409, "product_is_published");
    if (record.review_state !== "pending_review") return;
    if (await readManualReview(db, true))
      throw new HttpError(409, "product_is_pending_review");
    await db.query(
      `update shopsure.products set pilot_review_state='draft',
       pilot_review_revision=null,pilot_review_reason=null where id=$1`,
      [record.id],
    );
  }

  async function seller(c) {
    const actor = await identity(c, ["customer", "retailer"]);
    return { ...actor, retailerId: await requirePilotRetailer(pool, actor) };
  }
  async function scoped(c, run) {
    const actor = await identity(c, ["customer", "retailer"]);
    const id = validated(z.uuid(), c.req.param("id"));
    return withProduct(actor, id, run);
  }
  function withProduct(actor, id, run) {
    return withPilotRetailer(pool, actor, async (db, retailerId) => {
      const {
        rows: [record],
      } = await db.query(
        `select p.id,p.name,p.base_minor,p.active,p.pilot_blocked,p.retailer_id
         ${studioDetails ? ",p.pilot_category,p.pilot_description,p.pilot_details_revision" : ""}
         ${catalogueReview ? `,${reviewFields}` : ""}
         from shopsure.products p where p.id=$1 and p.retailer_id=$2 and p.pilot_catalogue for update`,
        [id, retailerId],
      );
      if (!record) throw new HttpError(404, "product_not_found");
      return run(db, id, actor, record);
    });
  }

  const publicationState = `case when p.active then 'published'
    ${catalogueReview ? "when p.pilot_blocked then 'withdrawn'" : ""} else 'draft' end`;
  const studioProjection = (manualReview) => `p.id,p.name,p.active,p.base_minor,
    ${catalogueReview ? `${manualReview ? reviewFields : `${publicationState} as review_state`},` : ""}
    ${
      studioDetails
        ? `p.pilot_category as category,p.pilot_description as description,
        ${
          taxonomy
            ? `p.pilot_subcategory as subcategory,
         (select id from shopsure.classifications where parent=p.pilot_category and child=p.pilot_subcategory) as classification_id,
         (select json_build_object('parent',q.parent,'child',q.child,'status',q.status,'reason',q.reason) from shopsure.classification_requests q where q.id=p.classification_request) as proposal,`
            : ""
        }
      p.pilot_details_revision as details_revision,p.size_guide,${customerPriceMinorSql} as price_minor,${promotionFields},`
        : ""
    }
    array(select key from shopsure.pilot_product_photos where product_id=p.id order by position) as photo_keys,
    coalesce((select json_agg(json_build_object('id',id,'size',size,'colour',colour,'stock',stock)
      order by size,colour,id) from shopsure.variants where product_id=p.id),'[]') as variants`;
  const studioProducts = (rows, manualReview) =>
    catalogueReview
      ? rows.map((row) => ({ ...row, review_required: manualReview }))
      : rows;

  app.get(path, async (c) => {
    const actor = await identity(c, ["customer", "retailer"]);
    return withPilotRetailer(pool, actor, async (db, retailerId) => {
      const manualReview = await readManualReview(db);
      const { rows } = await db.query(
        `select ${studioProjection(manualReview)} from shopsure.products p where p.retailer_id=$1 and p.pilot_catalogue
         order by p.id limit $2`,
        [retailerId, legacyProductLimit],
      );
      return c.json(studioProducts(rows, manualReview));
    });
  });

  app.get(path + "/page", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await identity(c, ["customer", "retailer"]);
    const { q, filter, sort, direction, after } = validated(
      cataloguePageInput,
      c.req.query(),
    );
    const sortColumn = catalogueSort[sort];
    const operator = direction === "asc" ? ">" : "<";
    return withPilotRetailer(pool, actor, async (db, retailerId) => {
      const manualReview = await readManualReview(db);
      const {
        rows: [result],
      } = await db.query(
        `with inventory as materialized (
          select p.id,p.active,lower(p.name) as sort_name,${customerPriceMinorSql} as price,
            ${catalogueReview && manualReview ? "p.pilot_review_state" : publicationState} as state,
            coalesce(v.stock,0) as stock,coalesce(v.low_variants,0) as low_variants
          from shopsure.products p
          left join lateral (
            select sum(stock) as stock,count(*) filter (where stock <= 3)::int as low_variants
            from shopsure.variants v where v.product_id=p.id
          ) v on true
          where p.retailer_id=$1 and p.pilot_catalogue
        ), matching as materialized (
          select * from inventory
          where strpos(sort_name,lower($2))>0
            and ($3='all' or ($3='low_stock' and active and state='published' and low_variants>0) or state=$3)
        ), cursor_row as (
          select ${sortColumn},id from matching where id=$4
        ), page as (
          select id,${sortColumn} from matching
          where $4::uuid is null or (${sortColumn},id) ${operator} (select ${sortColumn},id from cursor_row)
          order by ${sortColumn} ${direction},id ${direction} limit $5
        )
        select
          ($4::uuid is null or exists(select 1 from cursor_row)) as valid_cursor,
          (select count(*)::int from matching) as matches,
          (select json_build_object(
            'total', count(*)::int,
            'active', count(*) filter (where active and state='published')::int,
            'drafts', count(*) filter (where state='draft')::int,
            'in_review', count(*) filter (where state='pending_review')::int,
            'low_stock_variants', coalesce(sum(low_variants) filter (where active and state='published'),0)::int
          ) from inventory) as counts,
          (select coalesce(json_agg(listing order by page.${sortColumn} ${direction},page.id ${direction}), '[]')
            from page join lateral (
              select ${studioProjection(manualReview)} from shopsure.products p where p.id=page.id
            ) listing on true) as items`,
        [retailerId, q, filter, after ?? null, cataloguePageSize + 1],
      );
      if (!result.valid_cursor)
        throw new HttpError(409, "studio_catalogue_changed");
      const items = studioProducts(
        result.items.slice(0, cataloguePageSize),
        manualReview,
      );
      return c.json({
        items,
        ...(catalogueReview && { review_required: manualReview }),
        counts: result.counts,
        matches: result.matches,
        next: result.items.length > cataloguePageSize ? items.at(-1).id : null,
      });
    });
  });

  app.get(path + "/:id", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await identity(c, ["customer", "retailer"]);
    const id = validated(z.uuid(), c.req.param("id"));
    return withPilotRetailer(pool, actor, async (db, retailerId) => {
      const manualReview = await readManualReview(db);
      const { rows } = await db.query(
        `select ${studioProjection(manualReview)} from shopsure.products p where p.id=$1 and p.retailer_id=$2 and p.pilot_catalogue`,
        [id, retailerId],
      );
      if (!rows.length) throw new HttpError(404, "product_not_found");
      return c.json(studioProducts(rows, manualReview)[0]);
    });
  });

  app.get(path + "/:id/photo/:key", async (c) => {
    const actor = await identity(c, ["customer", "retailer"]);
    const id = validated(z.uuid(), c.req.param("id"));
    const key = validated(z.uuid(), c.req.param("key"));
    const photo = await withPilotRetailer(
      pool,
      actor,
      async (db, retailerId) => {
        const { rows } = await db.query(
          `select g.thumb from shopsure.pilot_product_photos g join shopsure.products p on p.id=g.product_id
       where p.id=$1 and p.retailer_id=$2 and g.key=$3`,
          [id, retailerId, key],
        );
        return rows[0];
      },
    );
    if (!photo) throw new HttpError(404, "not_found");
    return new Response(photo.thumb, {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  app.post(path, async (c) => {
    const actor = await identity(c, ["customer", "retailer"]);
    const input = await json(
      c,
      taxonomy
        ? productWithDetails.safeExtend({
            ...classificationFields,
            category: term.optional(),
          })
        : studioDetails
          ? productWithDetails
          : product,
    );
    if (input.size_guide) verifyGuide(input.size_guide, input.variants);
    return c.json(
      await withPilotRetailer(pool, actor, async (db, retailerId) => {
        if (studioDetails) {
          await lockStudioQuota(db, retailerId);
          const { rowCount } = await db.query(
            `select 1 from shopsure.products where retailer_id=$1 and pilot_catalogue limit $2`,
            [retailerId, productLimit],
          );
          if (rowCount === productLimit)
            throw new HttpError(409, "studio_product_limit");
        }
        const id = randomUUID();
        await db.query(
          `insert into shopsure.products(id,retailer_id,name,requires_size,base_minor,markup_minor,pilot_catalogue)
         values($1,$2,$3,$4,$5,0,true)`,
          [
            id,
            retailerId,
            input.name,
            input.variants[0].size !== null,
            input.base_minor,
          ],
        );
        if (studioDetails) {
          const pair = taxonomy
            ? await resolveClassification(db, input, actor.userId)
            : [input.category ?? null];
          await db.query(
            `update shopsure.products set pilot_category=$2, pilot_description=$3,
             pilot_details_revision=$4,size_guide=$5${taxonomy ? ",pilot_subcategory=$6,classification_request=$7" : ""} where id=$1`,
            [
              id,
              pair[0],
              input.description ?? null,
              randomUUID(),
              input.size_guide ? JSON.stringify(input.size_guide) : null,
              ...pair.slice(1),
            ],
          );
        }
        const variants = [];
        for (const variant of input.variants) {
          const variantId = randomUUID();
          await db.query(
            "insert into shopsure.variants(id,product_id,size,colour,stock) values($1,$2,$3,$4,$5)",
            [
              variantId,
              id,
              variant.size,
              variant.colour ?? null,
              variant.stock,
            ],
          );
          variants.push({ id: variantId, ...variant });
        }
        await audit(db, actor.userId, "pilot_product_created", id);
        return {
          id,
          name: input.name,
          active: false,
          ...(catalogueReview && { review_state: "draft" }),
          variants,
          photo_keys: [],
        };
      }),
      201,
    );
  });

  if (studioDetails) {
    app.put(path + "/:id/details", async (c) => {
      const input = await json(
        c,
        taxonomy ? detailsUpdate.extend(classificationFields) : detailsUpdate,
      );
      return c.json(
        await scoped(c, async (db, id, actor, record) => {
          await ensureDraft(db, record);
          if (
            (input.expected_revision?.toLowerCase() ?? null) !==
            record.pilot_details_revision
          )
            throw new HttpError(409, "product_details_changed");
          if (input.size_guide) {
            const { rows } = await db.query(
              "select size from shopsure.variants where product_id=$1",
              [id],
            );
            verifyGuide(input.size_guide, rows);
          }
          const pair = taxonomy
            ? await resolveClassification(db, input, actor.userId)
            : [input.category];
          const {
            rows: [updated],
          } = await db.query(
            `update shopsure.products p set name=$2, base_minor=$3, pilot_category=$4,
           pilot_description=$5, pilot_details_revision=$6,
           size_guide=coalesce($7::jsonb,size_guide)${taxonomy ? ",pilot_subcategory=$8,classification_request=$9" : ""} where id=$1
           returning id,name,base_minor,pilot_category as category,pilot_description as description,
             pilot_details_revision as details_revision,${customerPriceMinorSql} as price_minor`,
            [
              id,
              input.name,
              input.base_minor,
              pair[0],
              input.description,
              randomUUID(),
              input.size_guide ? JSON.stringify(input.size_guide) : null,
              ...pair.slice(1),
            ],
          );
          await audit(db, actor.userId, "pilot_product_details_updated", id);
          return updated;
        }),
      );
    });
    app.put(path + "/:id/photo/:key", (c) =>
      receivePhoto(c, validated(z.uuid(), c.req.param("key")).toLowerCase()),
    );
  }

  app.put(path + "/:id/photo", (c) => receivePhoto(c));
  async function receivePhoto(c, replacing) {
    const actor = await seller(c);
    const id = validated(z.uuid(), c.req.param("id"));
    const scope = await pool.query(
      "select active from shopsure.products where id=$1 and retailer_id=$2 and pilot_catalogue",
      [id, actor.retailerId],
    );
    if (!scope.rowCount) throw new HttpError(404, "product_not_found");
    if (scope.rows[0].active) throw new HttpError(409, "product_is_published");
    if (c.req.header("x-shopsure-request") !== "1")
      throw new HttpError(415, "image_required");
    const backdrop = c.req.query("background");
    if (backdrop !== undefined && !Object.hasOwn(productBackgrounds, backdrop))
      throw new HttpError(400, "invalid_input");
    const preview = c.req.query("preview") === "1";
    const { main, thumb } = await processImage(
      Buffer.from(await c.req.arrayBuffer()),
      c.req.header("content-type"),
      { background: productBackgrounds[backdrop] },
    );
    const media =
      trendsEnabled && !preview ? await trendMedia(main, thumb) : null;
    if (preview) {
      c.header("Cache-Control", "private, no-store");
      return c.json({
        preview: `data:image/webp;base64,${thumb.toString("base64")}`,
      });
    }
    return c.json(
      await withProduct(actor, id, async (db, productId, owner, record) => {
        await ensureDraft(db, record);
        const { rows } = await pilotPhotoKeys(db, productId);
        const keys = rows.map(({ key }) => key);
        const index = replacing ? keys.indexOf(replacing) : keys.length;
        if (index < 0) throw new HttpError(409, "gallery_changed");
        if (!replacing && keys.length >= 6)
          throw new HttpError(409, "photo_limit");
        const key = randomUUID();
        const digest = createHash("sha256").update(main).digest("hex");
        if (studioDetails) await lockStudioQuota(db, record.retailer_id);
        if (replacing) {
          await db.query(
            "delete from shopsure.pilot_product_photos where key=$1 and product_id=$2",
            [replacing, productId],
          );
        }
        if (studioDetails) {
          const {
            rows: [{ fits }],
          } = await db.query(
            `select coalesce(sum(octet_length(g.main) + octet_length(g.thumb)), 0) + $2::bigint <= $3::bigint as fits
             from shopsure.pilot_product_photos g join shopsure.products p on p.id=g.product_id
             where p.retailer_id=$1 and p.pilot_catalogue`,
            [
              record.retailer_id,
              main.byteLength + thumb.byteLength,
              photoStorageLimit,
            ],
          );
          if (!fits) throw new HttpError(409, "studio_photo_storage_limit");
        }
        const added = await db.query(
          `insert into shopsure.pilot_product_photos(key,product_id,digest,position,main,thumb)
         values($1,$2,$3,$4,$5,$6) on conflict(product_id,digest) do nothing`,
          [key, productId, digest, index + 1, main, thumb],
        );
        if (!added.rowCount) throw new HttpError(409, "duplicate_photo");
        if (media)
          await db.query(
            "insert into shopsure.trends_media(photo_key,width,height,blurhash) values($1,$2,$3,$4)",
            [key, media.width, media.height, media.blurhash],
          );
        await audit(
          db,
          owner.userId,
          replacing
            ? "pilot_product_photo_replaced"
            : "pilot_product_photo_added",
          productId,
        );
        keys[index] = key;
        return { photo_keys: keys, key };
      }),
      replacing ? 200 : 201,
    );
  }

  app.put(path + "/:id/gallery", async (c) => {
    const { keys, expected_keys } = await json(c, gallery);
    return c.json(
      await scoped(c, async (db, id, actor, record) => {
        await ensureDraft(db, record);
        const { rows } = await pilotPhotoKeys(db, id);
        const known = new Set(rows.map(({ key }) => key));
        if (
          expected_keys.length !== rows.length ||
          expected_keys.some((key, index) => key !== rows[index].key) ||
          keys.some((key) => !known.has(key))
        )
          throw new HttpError(409, "gallery_changed");
        await db.query(
          "delete from shopsure.pilot_product_photos where product_id=$1 and not(key=any($2::uuid[]))",
          [id, keys],
        );
        await db.query(
          `update shopsure.pilot_product_photos g set position=o.position
         from unnest($2::uuid[]) with ordinality as o(key, position)
         where g.product_id=$1 and g.key=o.key`,
          [id, keys],
        );
        await audit(db, actor.userId, "pilot_product_gallery_changed", id);
        return { photo_keys: keys };
      }),
    );
  });

  app.put(path + "/:id/publication", async (c) => {
    const { active } = await json(c, publication);
    const result = await scoped(c, async (db, id, actor, record) => {
      if (active && record.pilot_blocked)
        throw new HttpError(409, "pilot_product_blocked");
      if (catalogueReview) {
        const manualReview = await readManualReview(db, true);
        const evidence = await listingEvidence(db, record);
        const { photo_keys } = evidence;
        const current = {
          id,
          active: record.active,
          photo_keys,
          review_state: record.review_state,
          review_revision: record.review_revision,
          review_reason: record.review_reason,
        };
        if (
          active &&
          (record.active ||
            (manualReview && record.review_state === "pending_review"))
        )
          return current;
        if (!active && !record.active && record.review_state === "withdrawn")
          return current;
        if (
          active &&
          taxonomy &&
          !(
            await db.query(
              "select 1 from shopsure.products p join shopsure.classifications c on c.parent=p.pilot_category and c.child=p.pilot_subcategory and c.active where p.id=$1",
              [record.id],
            )
          ).rowCount
        )
          throw new HttpError(409, "classification_required");
        if (active) validateSubmission(record, evidence);
        const review_state = active ? "pending_review" : "withdrawn";
        const review_revision = active ? randomUUID() : null;
        await db.query(
          `update shopsure.products set active=false, pilot_review_state=$2,
           pilot_review_revision=$3, pilot_review_reason=null where id=$1`,
          [id, review_state, review_revision],
        );
        if (active && !manualReview) {
          // The same validated revision moves through both states under the
          // existing listing lock. No pending listing is visible mid-publish.
          await db.query(
            `update shopsure.products set active=true, image_key=$2,
              pilot_review_state='published' where id=$1`,
            [id, photo_keys[0]],
          );
          await auditReview(
            db,
            actor.userId,
            "pilot_product_published",
            id,
            review_revision,
          );
          return {
            ...current,
            active: true,
            review_state: "published",
            review_revision,
            review_reason: null,
          };
        }
        await auditReview(
          db,
          actor.userId,
          active ? "pilot_product_submitted" : "pilot_product_unpublished",
          id,
          review_revision ?? record.review_revision,
        );
        return {
          id,
          active: false,
          photo_keys,
          review_state,
          review_revision,
          review_reason: null,
        };
      }
      const { rows: photos } = await pilotPhotoKeys(db, id);
      if (active && photos.length < minimumListingPhotos)
        throw new HttpError(409, "product_needs_three_photos");
      if (
        active &&
        studioDetails &&
        (!record.pilot_category || !record.pilot_description)
      )
        throw new HttpError(409, "product_needs_details");
      await db.query(
        "update shopsure.products set active=$2,image_key=$3 where id=$1",
        [id, active, photos[0]?.key ?? null],
      );
      await audit(
        db,
        actor.userId,
        active ? "pilot_product_published" : "pilot_product_unpublished",
        id,
      );
      return { id, active, photo_keys: photos.map(({ key }) => key) };
    });
    invalidate();
    return c.json(result);
  });

  const staffPath = "/api/admin/pilot-products";
  app.get(staffPath, async (c) => {
    await identity(c, ["admin", "superadmin"]);
    const manualReview = await readManualReview(pool);
    const q = validated(cataloguePageInput.shape.q, c.req.query("q"));
    const { rows } = await pool.query(
      `select p.id,p.name,r.display_name as retailer,p.active,p.pilot_blocked as blocked
       ${catalogueReview ? `,${manualReview ? reviewFields : `${publicationState} as review_state,false as review_required`}` : ""}
       from shopsure.products p join shopsure.retailers r on r.id=p.retailer_id
       where p.pilot_catalogue and (strpos(lower(p.name),lower($1))>0 or strpos(lower(r.display_name),lower($1))>0)
       order by ${catalogueReview && manualReview ? "(p.pilot_review_state='pending_review') desc," : ""} p.name,p.id limit 100`,
      [q],
    );
    return c.json(rows);
  });

  if (catalogueReview) {
    async function reviewScope(c, mutate, run) {
      const actor = await identity(c, ["admin", "superadmin"]);
      const id = validated(z.uuid(), c.req.param("id"));
      return transaction(pool, async (db) => {
        const member = await db.query(
          "select 1 from shopsure.memberships where user_id=$1 and role=$2 for share",
          [actor.userId, actor.role],
        );
        if (!member.rowCount) throw new HttpError(403, "access_denied");
        // Match the retailer and checkout lock order before locking the product.
        const {
          rows: [retailer],
        } = await db.query(
          `select r.id,r.pilot_suspended from shopsure.retailers r join shopsure.products p
           on p.retailer_id=r.id where p.id=$1 and p.pilot_catalogue for share of r`,
          [id],
        );
        if (!retailer) throw new HttpError(404, "product_not_found");
        const {
          rows: [record],
        } = await db.query(
          `select p.id,p.name,p.active,p.base_minor,p.pilot_blocked,p.pilot_category,p.pilot_description,p.pilot_details_revision,
          ${taxonomy ? "p.pilot_subcategory," : ""}
           ${customerPriceMinorSql} as price_minor, ${reviewFields}
           from shopsure.products p where p.id=$1 for ${mutate ? "update" : "share"}`,
          [id],
        );
        if (mutate && retailer.pilot_suspended)
          throw new HttpError(409, "retailer_approval_required");
        if (
          !record ||
          (!mutate &&
            record.review_state !== "pending_review" &&
            !record.active)
        )
          throw new HttpError(404, "product_not_found");
        await db.query(
          "select set_config('shopsure.studio_retailer_id', $1, true)",
          [retailer.id],
        );
        return run(db, record, actor);
      });
    }

    app.get(staffPath + "/:id/review", async (c) =>
      c.json(
        await reviewScope(c, false, async (db, record) => ({
          id: record.id,
          name: record.name,
          active: record.active,
          category: record.pilot_category,
          ...(taxonomy && { subcategory: record.pilot_subcategory }),
          description: record.pilot_description,
          base_minor: record.base_minor,
          price_minor: record.price_minor,
          details_revision: record.pilot_details_revision,
          review_state: record.review_state,
          review_revision: record.review_revision,
          ...(await listingEvidence(db, record)),
        })),
      ),
    );

    app.get(staffPath + "/:id/photo/:key", async (c) => {
      const key = validated(z.uuid(), c.req.param("key"));
      const photo = await reviewScope(c, false, async (db, { id }) => {
        const { rows } = await db.query(
          "select main from shopsure.pilot_product_photos where product_id=$1 and key=$2",
          [id, key],
        );
        return rows[0];
      });
      if (!photo) throw new HttpError(404, "not_found");
      return new Response(photo.main, {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    });

    app.post(staffPath + "/:id/review", async (c) => {
      const input = await json(c, reviewDecision);
      const listing = await reviewScope(c, true, async (db, record, actor) => {
        if (!(await readManualReview(db, true)))
          throw new HttpError(404, "not_found");
        if (
          record.review_state !== "pending_review" ||
          record.pilot_blocked ||
          record.review_revision !== input.expected_revision.toLowerCase()
        )
          throw new HttpError(409, "pilot_product_changed");
        const active = input.action === "approve";
        const review_state = active
          ? "published"
          : input.action === "reject"
            ? "rejected"
            : "changes_requested";
        const evidence = await listingEvidence(db, record);
        if (
          active &&
          taxonomy &&
          !(
            await db.query(
              "select 1 from shopsure.products p join shopsure.classifications c on c.parent=p.pilot_category and c.child=p.pilot_subcategory and c.active where p.id=$1",
              [record.id],
            )
          ).rowCount
        )
          throw new HttpError(409, "classification_required");
        if (active) validateSubmission(record, evidence);
        const review_reason = input.reason ?? null;
        await db.query(
          `update shopsure.products set active=$2, image_key=$3, pilot_review_state=$4,
           pilot_review_reason=$5 where id=$1`,
          [
            record.id,
            active,
            evidence.photo_keys[0] ?? null,
            review_state,
            review_reason,
          ],
        );
        await auditReview(
          db,
          actor.userId,
          `pilot_product_${active ? "approved" : review_state}`,
          record.id,
          record.review_revision,
          review_reason,
        );
        return {
          id: record.id,
          active,
          review_state,
          review_reason,
          review_revision: record.review_revision,
          photo_keys: evidence.photo_keys,
        };
      });
      invalidate();
      return c.json(listing);
    });

    if (studioDetails) {
      app.post(staffPath + "/:id/details", async (c) => {
        const input = await json(c, detailsUpdate.omit({ size_guide: true }));
        const updated = await reviewScope(
          c,
          true,
          async (db, record, actor) => {
            if (await readManualReview(db, true))
              throw new HttpError(404, "not_found");
            if (
              taxonomy &&
              (!record.pilot_subcategory ||
                input.category !== record.pilot_category)
            )
              throw new HttpError(409, "classification_required");
            if (
              !record.active ||
              record.pilot_blocked ||
              (input.expected_revision?.toLowerCase() ?? null) !==
                record.pilot_details_revision
            )
              throw new HttpError(409, "product_details_changed");
            const evidence = await listingEvidence(db, record);
            validateSubmission(
              {
                name: input.name,
                base_minor: input.base_minor,
                pilot_category: input.category,
                pilot_description: input.description,
              },
              evidence,
            );
            const revision = randomUUID();
            // Preserve the database publication checks. All three writes commit
            // together under the product lock, so readers see a published listing.
            await db.query(
              `update shopsure.products set active=false,pilot_review_state='draft' where id=$1`,
              [record.id],
            );
            await db.query(
              `update shopsure.products set name=$2,base_minor=$3,pilot_category=$4,pilot_description=$5,
             pilot_details_revision=$6,pilot_review_state='pending_review',pilot_review_revision=$6,
             pilot_review_reason=null where id=$1`,
              [
                record.id,
                input.name,
                input.base_minor,
                input.category,
                input.description,
                revision,
              ],
            );
            await db.query(
              `update shopsure.products set active=true,pilot_review_state='published',image_key=$2 where id=$1`,
              [record.id, evidence.photo_keys[0]],
            );
            await auditReview(
              db,
              actor.userId,
              "pilot_product_staff_details_updated",
              record.id,
              revision,
            );
            return {
              id: record.id,
              name: input.name,
              active: true,
              details_revision: revision,
            };
          },
        );
        invalidate();
        return c.json(updated);
      });
    }
  }

  app.post(staffPath + "/:id/moderation", async (c) => {
    const actor = await identity(c, ["admin", "superadmin"]);
    const id = validated(z.uuid(), c.req.param("id"));
    const { blocked, expected_active } = await json(c, moderation);
    const listing = await transaction(pool, async (db) => {
      const { rowCount } = await db.query(
        "select 1 from shopsure.memberships where user_id=$1 and role=$2 for share",
        [actor.userId, actor.role],
      );
      if (!rowCount) throw new HttpError(403, "access_denied");
      const {
        rows: [product],
      } = await db.query(
        "select id,retailer_id,active,pilot_blocked as blocked from shopsure.products where id=$1 and pilot_catalogue for update",
        [id],
      );
      if (!product) throw new HttpError(404, "product_not_found");
      if (product.blocked === blocked) return product;
      if (product.active !== expected_active)
        throw new HttpError(409, "pilot_product_changed");
      await db.query(
        `update shopsure.products set pilot_blocked=$2,active=false
         ${catalogueReview ? ", pilot_review_state=case when $2 then 'withdrawn' else 'draft' end, pilot_review_revision=null, pilot_review_reason=null" : ""}
         where id=$1`,
        [id, blocked],
      );
      await audit(
        db,
        actor.userId,
        blocked ? "pilot_product_blocked" : "pilot_product_unblocked",
        product.id,
      );
      if (blocked && product.active)
        await notifyProductRemoval?.(db, product.retailer_id, actor.userId);
      return { id: product.id, active: false, blocked };
    });
    invalidate();
    return c.json(listing);
  });

  if (catalogueReview) {
    app.put(path + "/:id/variants/options", async (c) => {
      const input = await json(c, variantOptions);
      const result = await scoped(c, async (db, id, actor, record) => {
        await ensureDraft(db, record);
        if (
          (input.expected_revision?.toLowerCase() ?? null) !==
          record.pilot_details_revision
        )
          throw new HttpError(409, "product_details_changed");
        const { variants } = await listingEvidence(db, record);
        const variantId = input.id?.toLowerCase();
        const previous = variants.find((variant) => variant.id === variantId);
        if (variantId && !previous)
          throw new HttpError(404, "variant_not_found");
        if (previous) {
          const published = await db.query(
            `select 1 from shopsure.audit where subject_id=$1
             and action in ('pilot_product_published','pilot_product_approved') limit 1`,
            [id],
          );
          if (published.rowCount)
            throw new HttpError(409, "variant_options_locked");
        }
        const option = {
          size: input.size,
          colour: input.colour,
          stock: previous?.stock ?? input.initial_stock,
        };
        const next = [
          ...variants
            .filter((v) => v.id !== variantId)
            .map(({ size, colour, stock }) => ({ size, colour, stock })),
          option,
        ];
        if (next.length > maximumVariants || !uniqueOptions(next))
          throw new HttpError(409, "variant_options_invalid");
        const resultId = variantId ?? randomUUID();
        if (previous) {
          await db.query(
            "update shopsure.variants set size=$2,colour=$3 where id=$1",
            [resultId, option.size, option.colour],
          );
        } else {
          await db.query(
            "insert into shopsure.variants(id,product_id,size,colour,stock) values($1,$2,$3,$4,$5)",
            [resultId, id, option.size, option.colour, option.stock],
          );
        }
        await db.query(
          "update shopsure.products set requires_size=$2,pilot_details_revision=$3 where id=$1",
          [id, next.some(({ size }) => size !== null), randomUUID()],
        );
        await audit(
          db,
          actor.userId,
          "pilot_product_variant_options_changed",
          id,
        );
        return { id: resultId, ...option };
      });
      return c.json(result);
    });
  }

  app.put(path + "/:id/variants/:variant", async (c) => {
    const actor = await identity(c, ["customer", "retailer"]);
    const id = validated(z.uuid(), c.req.param("id"));
    const variantId = validated(z.uuid(), c.req.param("variant"));
    const input = await json(c, stockChange);
    const result = await withPilotRetailer(
      pool,
      actor,
      async (db, retailerId) => {
        const {
          rows: [variant],
        } = await db.query(
          `update shopsure.variants v set stock=$1 from shopsure.products p
         where v.product_id=p.id and p.id=$2 and v.id=$3 and v.stock=$4
           and p.retailer_id=$5 and p.pilot_catalogue returning v.id,v.size,v.colour,v.stock`,
          [input.stock, id, variantId, input.expected_stock, retailerId],
        );
        if (!variant) throw new HttpError(409, "variant_stock_changed");
        await audit(db, actor.userId, "pilot_product_stock_changed", id);
        return variant;
      },
    );
    invalidate();
    return c.json(result);
  });
}

export async function trendMedia(main, thumb) {
  const { encode } = await import("blurhash");
  const { width, height } = await sharp(main).metadata();
  const { data, info } = await sharp(thumb)
    .resize(32, 32, { fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return {
    width,
    height,
    blurhash: encode(
      new Uint8ClampedArray(data),
      info.width,
      info.height,
      4,
      3,
    ),
  };
}
