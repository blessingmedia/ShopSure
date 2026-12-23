import { randomUUID } from "node:crypto";
import { bodyLimit } from "hono/body-limit";
import sharp from "sharp";
import { z } from "zod";
import { eligible } from "./trends.js";
import { audit, customerPriceMinorSql } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";
import { withPilotRetailer } from "./pilot-retailer.js";
import { maxUploadBytes, processImage } from "./storage.js";

const prefix = "/api/trends/editor";
const outfits = prefix + "/outfits";
const roleList = ["admin", "superadmin", "customer", "retailer"];
const title = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[^\p{Cc}]+$/u);
const revision = z.strictObject({ revision: z.uuid() });
const create = z.strictObject({ id: z.uuid(), title });
const item = z.strictObject({
  product_id: z.uuid(),
  photo_key: z.uuid().nullable(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});
const edit = revision.extend({
  title,
  items: z
    .array(item)
    .max(6)
    .refine(
      (entries) =>
        new Set(entries.map(({ product_id }) => product_id)).size ===
        entries.length,
    ),
});
const actions = z.enum(["publish", "unpublish", "archive"]);
const paging = z.object({ after: z.uuid().optional() });
const search = paging.extend({
  own: z.enum(["true", "false"]).optional(),
  q: z.string().trim().max(100).default(""),
});
const pageSize = 24;
const scopeSql = "not fixture_only and ($2::boolean or retailer_id=$3::uuid)";
const columns =
  "id,title,retailer_id,revision,published,archived_at,width,height,updated_at";
const publishedProduct =
  "p.pilot_catalogue and p.active and not p.pilot_blocked and p.pilot_review_state='published' and p.image_key is not null";
const inStock =
  "exists(select 1 from shopsure.variants v where v.product_id=p.id and v.stock>0 and (not p.requires_size or nullif(trim(v.size),'') is not null))";
const productFields = `p.id,p.name,p.image_key,p.retailer_id,p.pilot_category as category,(select display_name from shopsure.retailers where id=p.retailer_id) as seller_name,${customerPriceMinorSql} as price_minor,(${publishedProduct} and ${inStock}) as available`;
const eventForAction = {
  publish: "trends_outfit_published",
  unpublish: "trends_outfit_unpublished",
  archive: "trends_outfit_archived",
};

function withEditor(pool, actor, run) {
  if (actor.role === "customer" || actor.role === "retailer")
    return withPilotRetailer(pool, actor, (db, retailerId) =>
      run(db, [false, retailerId]),
    );
  return transaction(pool, async (db) => {
    const staff = await db.query(
      "select 1 from shopsure.memberships where user_id=$1 and role=$2 and role in ('admin','superadmin') for share",
      [actor.userId, actor.role],
    );
    if (!staff.rowCount) throw new HttpError(403, "access_denied");
    await db.query(
      "select set_config('shopsure.trends_editor_staff_id',$1,true)",
      [actor.userId],
    );
    return run(db, [true, null]);
  });
}

async function findOutfit(db, scope, id, lock = false) {
  const {
    rows: [record],
  } = await db.query(
    `select ${columns} from shopsure.trends_outfits where id=$1 and ${scopeSql}${lock ? " for update" : ""}`,
    [id, ...scope],
  );
  if (!record) throw new HttpError(404, "trends_outfit_not_found");
  return record;
}

function appearance(record) {
  const {
    id,
    title,
    revision,
    published,
    archived_at,
    width,
    height,
    updated_at,
  } = record;
  return {
    id,
    title,
    revision,
    state: archived_at ? "archived" : published ? "published" : "draft",
    photo: width
      ? { url: `${outfits}/${id}/photo/${revision}`, width, height }
      : null,
    updated_at,
    ...(published && !archived_at && { public_path: "/outfit/" + id }),
    ...(record.thumbnails && { thumbnails: record.thumbnails }),
  };
}

async function detail(db, record) {
  const { rows } = await db.query(
    `select i.product_id,case when presentation.id is not null then i.photo_key end as photo_key,
      i.x::float,i.y::float,(i.x<>0 or i.y<>0) as tagged,
      coalesce(to_jsonb(presentation),jsonb_build_object('id',i.product_id,'name','Unavailable item','available',false,'photo_keys','[]'::jsonb,'image_key',null)) as product
     from shopsure.trends_outfit_items i
     left join lateral (select ${productFields},array(select ph.key from shopsure.pilot_product_photos ph where ph.product_id=p.id order by ph.position) as photo_keys from shopsure.products p where p.id=i.product_id and ${publishedProduct} and exists(select 1 from shopsure.retailers r where r.id=p.retailer_id and not r.pilot_suspended)) presentation on true
     where i.outfit_id=$1 order by i.position`,
    [record.id],
  );
  const curator = await db.query(
    "select display_name from shopsure.retailers where id=$1",
    [record.retailer_id],
  );
  return {
    ...appearance(record),
    curator_name: curator.rows[0]?.display_name,
    items: rows,
  };
}

function requireRevision(record, expected) {
  if (record.revision !== expected)
    throw new HttpError(409, "trends_outfit_changed");
}

function requireDraft(record) {
  if (record.published || record.archived_at)
    throw new HttpError(409, "trends_outfit_not_editable");
}

async function checkChoices(db, retailer, items, requireStock = false) {
  if (!items.length) return;
  const { rowCount } = await db.query(
    `select p.id from jsonb_to_recordset($1::jsonb) as i(product_id uuid,photo_key uuid)
     join shopsure.products p on p.id=i.product_id
     join shopsure.retailers r on r.id=p.retailer_id and not r.pilot_suspended
     where ($2::uuid is null or p.retailer_id=$2) and ${publishedProduct}
       and (not $3::boolean or (${eligible}))
       and (i.photo_key is null or exists (
         select 1 from shopsure.pilot_product_photos ph where ph.key=i.photo_key and ph.product_id=p.id
       )) order by p.id for share of p`,
    [JSON.stringify(items), retailer, requireStock],
  );
  if (rowCount !== items.length)
    throw new HttpError(409, "trends_outfit_product_unavailable");
}

function page(rows) {
  const items = rows.slice(0, pageSize);
  return { items, next: rows.length > pageSize ? items.at(-1).id : null };
}

export function registerTrendsEditor(
  app,
  { pool, identity, json, validated, marketplaceTrends, qaMarketplace },
) {
  const actorFor = (c) =>
    identity(c, marketplaceTrends ? ["customer", "retailer"] : roleList);
  const outfitId = (c) => validated(z.uuid(), c.req.param("id"));
  const photoRevision = (c) => validated(z.uuid(), c.req.param("revision"));

  app.use(prefix + "/*", async (c, next) => {
    c.header("Cache-Control", "private, no-store");
    await next();
  });

  app.get("/outfit/:id", async (c) => {
    const id = outfitId(c);
    c.header("Cache-Control", "private, no-store");
    const { rows } = await pool.query(
      `select o.id from shopsure.trends_outfits o
      where o.id=$1 and o.published and o.archived_at is null and not o.fixture_only
      and o.image is not null and exists(select 1 from shopsure.retailers r where r.id=o.retailer_id and not r.pilot_suspended)
      and (select count(*) from shopsure.trends_outfit_items i where i.outfit_id=o.id)>=2
      and not exists(select 1 from shopsure.trends_outfit_items i where i.outfit_id=o.id and not exists(
        select 1 from shopsure.products p where p.id=i.product_id and ${eligible}))`,
      [id],
    );
    if (!rows.length) throw new HttpError(404, "not_found");
    c.header(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'",
    );
    const url =
      (qaMarketplace ? "shopsure-pilotci" : "shopsure") + ":///outfit/" + id;
    return c.html(
      `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ShopSure outfit</title><link rel="stylesheet" href="/product-preview.css"><main><h1>ShopSure</h1><a href="${url}">Open outfit on ShopSure</a></main></html>`,
    );
  });

  app.get(prefix + "/products", async (c) => {
    const actor = await actorFor(c);
    const query = validated(search, c.req.query());
    return c.json(
      await withEditor(pool, actor, async (db, [, retailer]) => {
        const { rows } = await db.query(
          `select ${productFields},p.retailer_id=$5::uuid as own, array(
          select ph.key from shopsure.pilot_product_photos ph where ph.product_id=p.id order by ph.position
        ) as photo_keys from shopsure.products p
        join shopsure.retailers r on r.id=p.retailer_id and not r.pilot_suspended
        where ($1::uuid is null or p.retailer_id=$1) and ${eligible}
          and ($2::uuid is null or p.id<$2)
          and ($3::text='' or strpos(lower(p.name),lower($3))>0 or strpos(lower(r.display_name),lower($3))>0)
        order by p.id desc limit $4`,
          [
            marketplaceTrends && query.own !== "true" ? null : retailer,
            query.after ?? null,
            query.q,
            pageSize + 1,
            retailer,
          ],
        );
        return page(rows);
      }),
    );
  });

  app.get(outfits, async (c) => {
    const actor = await actorFor(c);
    const { after } = validated(paging, c.req.query());
    return c.json(
      await withEditor(pool, actor, async (db, scope) => {
        const { rows } = await db.query(
          `select ${columns},array(select coalesce(i.photo_key::text,p.image_key::text) from shopsure.trends_outfit_items i join shopsure.products p on p.id=i.product_id where i.outfit_id=o.id and ${eligible} order by i.position) as thumbnails from shopsure.trends_outfits o
         where ($1::uuid is null or id<$1) and ${scopeSql} order by id desc limit $4`,
          [after ?? null, ...scope, pageSize + 1],
        );
        return page(rows.map(appearance));
      }),
    );
  });

  app.post(outfits, async (c) => {
    const actor = await actorFor(c);
    const input = await json(c, create);
    const result = await withEditor(pool, actor, async (db, scope) => {
      const {
        rows: [inserted],
      } = await db.query(
        `insert into shopsure.trends_outfits(id,title,retailer_id) values($1,$2,$3)
         on conflict do nothing returning ${columns}`,
        [input.id, input.title, scope[1]],
      );
      if (inserted) {
        await audit(db, actor.userId, "trends_outfit_created", input.id);
        return { created: true, outfit: await detail(db, inserted) };
      }
      const found = await findOutfit(db, scope, input.id).catch((error) => {
        if (error.status === 404)
          throw new HttpError(409, "trends_outfit_id_unavailable");
        throw error;
      });
      if (found.retailer_id !== scope[1])
        throw new HttpError(409, "trends_outfit_id_unavailable");
      return { created: false, outfit: await detail(db, found) };
    });
    return c.json(result.outfit, result.created ? 201 : 200);
  });

  app.get(outfits + "/:id", async (c) => {
    const actor = await actorFor(c);
    const id = outfitId(c);
    return c.json(
      await withEditor(pool, actor, async (db, scope) =>
        detail(db, await findOutfit(db, scope, id)),
      ),
    );
  });

  app.put(outfits + "/:id", async (c) => {
    const actor = await actorFor(c);
    const id = outfitId(c);
    const input = await json(c, edit);
    return c.json(
      await withEditor(pool, actor, async (db, scope) => {
        const found = await findOutfit(db, scope, id, true);
        requireRevision(found, input.revision);
        requireDraft(found);
        await checkChoices(
          db,
          marketplaceTrends ? null : found.retailer_id,
          input.items,
        );
        await db.query(
          "delete from shopsure.trends_outfit_items where outfit_id=$1",
          [id],
        );
        await db.query(
          `insert into shopsure.trends_outfit_items(outfit_id,position,product_id,photo_key,x,y)
         select $1,position,(v->>'product_id')::uuid,(v->>'photo_key')::uuid,(v->>'x')::numeric,(v->>'y')::numeric
         from jsonb_array_elements($2::jsonb) with ordinality i(v,position)`,
          [id, JSON.stringify(input.items)],
        );
        const {
          rows: [record],
        } = await db.query(
          `update shopsure.trends_outfits set title=$2,revision=$3,updated_at=statement_timestamp()
         where id=$1 returning ${columns}`,
          [id, input.title, randomUUID()],
        );
        await audit(db, actor.userId, "trends_outfit_saved", id);
        return detail(db, record);
      }),
    );
  });

  const photoPath = outfits + "/:id/photo/:revision";
  app.get(photoPath, async (c) => {
    const actor = await actorFor(c);
    const id = outfitId(c);
    const expected = photoRevision(c);
    const image = await withEditor(pool, actor, async (db, scope) => {
      const {
        rows: [record],
      } = await db.query(
        `select image from shopsure.trends_outfits where id=$1 and ${scopeSql} and revision=$4`,
        [id, ...scope, expected],
      );
      if (!record?.image)
        throw new HttpError(404, "trends_outfit_photo_not_found");
      return record.image;
    });
    return c.body(image, 200, {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
    });
  });

  app.put(
    photoPath,
    bodyLimit({
      maxSize: maxUploadBytes,
      onError: (c) => c.json({ code: "body_too_large" }, 413),
    }),
    async (c) => {
      const actor = await actorFor(c);
      const id = outfitId(c);
      const expected = photoRevision(c);
      if (c.req.header("x-shopsure-request") !== "1")
        throw new HttpError(415, "image_required");
      await withEditor(pool, actor, async (db, scope) => {
        const found = await findOutfit(db, scope, id);
        requireRevision(found, expected);
        requireDraft(found);
      });
      const { main } = await processImage(
        Buffer.from(await c.req.arrayBuffer()),
        c.req.header("content-type"),
        { thumbnail: false },
      );
      if (main.length > 2_000_000) throw new HttpError(413, "body_too_large");
      const { width, height } = await sharp(main).metadata();
      return c.json(
        await withEditor(pool, actor, async (db, scope) => {
          const found = await findOutfit(db, scope, id, true);
          requireRevision(found, expected);
          requireDraft(found);
          const {
            rows: [record],
          } = await db.query(
            `update shopsure.trends_outfits set image=$2,width=$3,height=$4,revision=$5,updated_at=statement_timestamp()
         where id=$1 returning ${columns}`,
            [id, main, width, height, randomUUID()],
          );
          // (0,0) denotes a missing pin in drafts. The runtime can only insert/delete item rows.
          const links = await db.query(
            "delete from shopsure.trends_outfit_items where outfit_id=$1 returning position,product_id,photo_key",
            [id],
          );
          if (links.rows.length)
            await db.query(
              `insert into shopsure.trends_outfit_items(outfit_id,position,product_id,photo_key,x,y)
            select $1,position,product_id,photo_key,0,0 from jsonb_to_recordset($2::jsonb) as saved(position int,product_id uuid,photo_key uuid)`,
              [id, JSON.stringify(links.rows)],
            );
          await audit(db, actor.userId, "trends_outfit_photo_saved", id);
          return detail(db, record);
        }),
      );
    },
  );

  app.post(outfits + "/:id/:action", async (c) => {
    const actor = await actorFor(c);
    const id = outfitId(c);
    const action = validated(actions, c.req.param("action"));
    const input = await json(c, revision);
    return c.json(
      await withEditor(pool, actor, async (db, scope) => {
        const found = await findOutfit(db, scope, id, true);
        requireRevision(found, input.revision);
        if (
          found.archived_at ||
          (action === "unpublish" && !found.published) ||
          (action === "publish" && found.published)
        )
          throw new HttpError(409, "trends_outfit_state_changed");
        if (action === "publish") {
          const { rows: items } = await db.query(
            "select product_id,photo_key,(x<>0 or y<>0) as tagged from shopsure.trends_outfit_items where outfit_id=$1 order by position",
            [id],
          );
          if (!found.width || items.length < 2 || items.some((i) => !i.tagged))
            throw new HttpError(409, "trends_outfit_incomplete");
          await checkChoices(
            db,
            marketplaceTrends ? null : found.retailer_id,
            items,
            true,
          );
        }
        const {
          rows: [record],
        } = await db.query(
          `update shopsure.trends_outfits set published=$2,revision=$3,updated_at=statement_timestamp(),
           archived_at=case when $4::boolean then statement_timestamp() end
         where id=$1 returning ${columns}`,
          [id, action === "publish", randomUUID(), action === "archive"],
        );
        await audit(db, actor.userId, eventForAction[action], id);
        return detail(db, record);
      }),
    );
  });
}
