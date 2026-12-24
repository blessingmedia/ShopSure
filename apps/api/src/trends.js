import { z } from "zod";
import { html } from "hono/html";

import { listingCategories } from "../../../packages/core/studio/domain.js";
import {
  customerPriceMinorSql,
  customerTransaction,
  promotionPercentSql,
  regularPriceSql,
} from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";
import { visualModel } from "./visual-search.js";

function productPage(name, image, url, id, marketplace, priceMinor) {
  const price = "US$" + (priceMinor / 100).toFixed(2);
  const appLink =
    (marketplace ? "shopsure" : "shopsure-pilotci") + ":///product/" + id;
  return html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>${name} | ShopSure</title>
        <link rel="stylesheet" href="/product-preview.css" />
        <meta
          property="og:description"
          content="${price} · See current sizes and colours on ShopSure."
        />
        <link rel="canonical" href="${url}" />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="ShopSure" />
        <meta property="og:title" content="${name} on ShopSure" />
        <meta property="og:url" content="${url}" />
        <meta property="og:image" content="${image}" />
        <meta property="og:image:alt" content="${name}" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body>
        <header>ShopSure</header>
        <main>
          <img alt="${name}" src="${image}" fetchpriority="high" />
          <section>
            <h1>${name}</h1>
            <strong>${price}</strong>
            <p>Choose your size and colour in the ShopSure app.</p>
            <a href="${appLink}">Open in ShopSure</a>
          </section>
        </main>
      </body>
    </html>`;
}
const chips = [
  { id: "streetwear", label: "Streetwear" },
  { id: "under_20", label: "Under $20" },
  { id: "minimalist", label: "Minimalist" },
  { id: "sneakers", label: "Sneakers" },
  { id: "casual", label: "Casual" },
  { id: "workwear", label: "Workwear" },
  { id: "accessories", label: "Accessories" },
];
const interest = z.enum(chips.map(({ id }) => id));
const filter = z.object({
  tab: z
    .enum(["for_you", "trending", "new_in", "outfits", "deals"])
    .default("for_you"),
  after: z.uuid().optional(),
  interest: interest.optional(),
  interests: z
    .string()
    .max(100)
    .transform((value, ctx) => {
      const parsed = z
        .array(interest)
        .max(chips.length)
        .safeParse(value ? value.split(",") : []);
      if (parsed.success) return [...new Set(parsed.data)];
      ctx.addIssue({ code: "custom", message: "Invalid shopping interests." });
      return z.NEVER;
    })
    .optional(),
  category: z.enum(listingCategories).optional(),
  max_price_minor: z.coerce.number().int().min(1).max(2000000).optional(),
  colour: z.string().trim().min(1).max(40).optional(),
  size: z.string().trim().min(1).max(40).optional(),
});
const pageSize = 20;
const availableVariant =
  "v.stock > 0 and (not p.requires_size or nullif(trim(v.size),'') is not null)";
export const eligible = `p.active and p.image_key is not null and p.pilot_catalogue
   and not p.pilot_blocked and p.pilot_review_state='published'
   and exists (select 1 from shopsure.retailers r where r.id=p.retailer_id and not r.pilot_suspended)
   and exists (select 1 from shopsure.pilot_product_photos ph where ph.product_id=p.id
     group by ph.product_id having count(distinct ph.digest)>=3 and bool_or(ph.key::text=p.image_key::text))
   and exists (
   select 1 from shopsure.variants v where v.product_id=p.id and ${availableVariant}
)`;
const publicFields = `
  p.id,p.name,p.requires_size,p.image_key,
  (select r.display_name from shopsure.retailers r where r.id=p.retailer_id) as seller_name,
  ${promotionPercentSql} as discount_percent,
  case when ${promotionPercentSql} is not null then ${regularPriceSql} end as previous_minor,
  ${customerPriceMinorSql} as price_minor,p.pilot_category as category,
  coalesce(media.width,d.width) as width,coalesce(media.height,d.height) as height,media.blurhash
`;
const variants = `(
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',v.id,'size',v.size,'colour',v.colour,'inStock',v.stock>0
  ) order by v.size,v.colour,v.id),'[]'::jsonb)
  from shopsure.variants v where v.product_id=p.id
)`;
const currentOffer = `
  ${promotionPercentSql} is not null or f.promotional_minor=${customerPriceMinorSql}
  and f.starts_at<=statement_timestamp() and f.ends_at>statement_timestamp()
`;

function publicProduct(row, photo = row.image_key) {
  const {
    id,
    name,
    requires_size,
    image_key,
    price_minor,
    category,
    variants,
    width,
    height,
    previous_minor,
    legacy_previous,
    discount_percent,
    seller_name,
  } = row;
  return {
    id,
    name,
    requires_size,
    image_key,
    price_minor,
    category,
    variants,
    ...(width && height && { width, height }),
    ...(row.blurhash && photo === image_key && { blurhash: row.blurhash }),
    ...(photo && {
      image_url: `/media/${encodeURIComponent(photo)}/${width ? "main" : "thumb"}`,
    }),
    ...(seller_name && { seller_name }),
    ...(discount_percent && { discount_percent }),
    ...((previous_minor || legacy_previous) && {
      previous_minor: previous_minor ?? legacy_previous,
    }),
  };
}

async function readProfile(db, customerId) {
  if (!customerId) return { interests: [], fixture_enabled: false };
  const {
    rows: [profile],
  } = await db.query(
    "select interests,fixture_enabled from shopsure.trends_profiles where customer_id=$1",
    [customerId],
  );
  return profile ?? { interests: [], fixture_enabled: false };
}

// The base Trends schema predates the editor's archived_at column.
const outfitNotArchived = "to_jsonb(o)->>'archived_at' is null";

async function readOutfits(
  db,
  profile,
  customerId,
  { saved = false, outfitId = null } = {},
) {
  const { rows } = await db.query(
    `
    select o.id,o.title,o.width,o.height,o.revision,o.curator_name,jsonb_agg(jsonb_build_object(
      'product',to_jsonb(listing),
      'photo_key', case when i.photo_key is not null and exists (
        select 1 from shopsure.pilot_product_photos ph where ph.key=i.photo_key and ph.product_id=listing.id
      ) then i.photo_key end,
      'x', i.x,'y',i.y
    ) order by i.position) as items
    from (
      select id,title,width,height,revision,
        (select r.display_name from shopsure.retailers r where r.id=(to_jsonb(o)->>'retailer_id')::uuid) as curator_name
        from shopsure.trends_outfits o
      where published and ${outfitNotArchived} and (not fixture_only or $1::boolean) and ($4::uuid is null or o.id=$4)
        and (not $2::boolean or exists(select 1 from shopsure.trends_saved_outfits s where s.customer_id=$3 and s.outfit_id=o.id))
      order by id limit 20
    ) o join shopsure.trends_outfit_items i on i.outfit_id=o.id
    join lateral (
      select ${publicFields},${variants} as variants
      from shopsure.products p
      left join shopsure.trends_media media on media.photo_key::text=p.image_key
      left join shopsure.trends_product_details d on d.product_id=p.id
      where p.id=i.product_id and ${eligible}
    ) listing on true
    group by o.id,o.title,o.width,o.height,o.revision,o.curator_name having count(*)>=2 and count(*)=(select count(*) from shopsure.trends_outfit_items all_items where all_items.outfit_id=o.id)
    order by o.id
  `,
    [profile.fixture_enabled, saved, customerId, outfitId],
  );
  return rows.map(
    ({ id, title, width, height, revision, items, curator_name }) => ({
      id,
      curator_name,
      title,
      width,
      height,
      image_url: `/api/trends/outfits/${id}/photo?v=${revision}`,
      items: items.map(({ product, photo_key, x, y }) => ({
        product: publicProduct(
          photo_key ? { ...product, width: null, height: null } : product,
          photo_key ?? product.image_key,
        ),
        x,
        y,
      })),
    }),
  );
}

async function readRanked(db, customerId, profile, options) {
  if (options.tab === "outfits") return { items: [], next: null };
  const { rows } = await db.query(
    `
    with preference as materialized (
      select v.pilot_category as category,v.child,
        least(10,sum(v.points)) as points
      from (
        select p.pilot_category,to_jsonb(p)->>'pilot_subcategory' as child, 4 as points from shopsure.cart_items c
          join shopsure.variants v on v.id=c.variant_id join shopsure.products p on p.id=v.product_id
          where c.customer_id=$1 and p.active
        union all
        select p.pilot_category,to_jsonb(p)->>'pilot_subcategory' as child, 3 as points from shopsure.customer_wishlist w
          join shopsure.products p on p.id=w.product_id where w.customer_id=$1 and p.active
        union all
        select p.pilot_category,to_jsonb(p)->>'pilot_subcategory' as child, 5 as points from shopsure.trends_feedback w
          join shopsure.products p on p.id=w.product_id where w.customer_id=$1 and p.active
            and w.preference='more' and w.updated_at > statement_timestamp()-interval '60 days'
      ) v group by grouping sets ((v.pilot_category),(v.pilot_category,v.child)) having grouping(v.child)=1 or v.child is not null
    ), purchase_activity as materialized (
      select v.product_id, count(distinct o.customer_id)::int as buyers
      from shopsure.orders o join shopsure.order_items i on i.order_id=o.id
      join shopsure.variants v on v.id=i.variant_id
      where $2='trending' and o.created_at >= statement_timestamp()-interval '14 days'
        and o.status in ('paid','packed','ready_for_pickup','released')
      group by v.product_id
    ), ranked as materialized (
      select ${publicFields}, case when ${currentOffer} then f.previous_minor end as legacy_previous,
        case
          when $3 and $2='for_you' and d.fixture_rank is not null then 100000-d.fixture_rank
          when $2='trending' then coalesce(pa.buyers,0)
          when $2='new_in' then coalesce(extract(epoch from published.occurred_at)::bigint,0)
          when $2='deals' then case when ${promotionPercentSql} is not null then ${regularPriceSql} - ${customerPriceMinorSql} else coalesce(f.previous_minor-f.promotional_minor,0) end
          else coalesce(pref.points,0) + 2*coalesce(specific.points,0)
             + case when published.occurred_at > statement_timestamp()-interval '7 days' then 3 else 0 end
             + case when exists(select 1 from shopsure.cart_items c join shopsure.variants cv on cv.id=c.variant_id
                      where c.customer_id=$1 and cv.product_id=p.id) then -12 else 0 end
             + case when d.tags && $4::text[] then 12 else 0 end
             + case when feedback.preference='more' then 9 else 0 end
        end as score
      from shopsure.products p
      left join shopsure.trends_media media on media.photo_key::text=p.image_key
      left join shopsure.trends_product_details d on d.product_id=p.id
      left join shopsure.trends_feedback feedback on feedback.product_id=p.id and feedback.customer_id=$1
      left join preference pref on pref.category=p.pilot_category and pref.child is null
      left join preference specific on specific.category=p.pilot_category and specific.child=(to_jsonb(p)->>'pilot_subcategory')
      left join purchase_activity pa on pa.product_id=p.id
      left join shopsure.trends_offers f on f.product_id=p.id
      left join lateral (
        select a.occurred_at from shopsure.audit a where a.subject_id=p.id::text and $2 in ('new_in','for_you')
          and a.action in ('pilot_product_published','pilot_product_approved')
        order by a.id desc limit 1
      ) published on true
      where ${eligible} and feedback.preference is distinct from 'hide'
        and (coalesce($5,'')='' or p.pilot_category=$5)
        and ($6::int is null or ${customerPriceMinorSql} <= $6)
        and (coalesce($7,'')='' or $7=any(d.tags) or ($7='under_20' and ${customerPriceMinorSql}<2000)
             or ($7='sneakers' and p.pilot_category='Shoes' and p.name ilike '%sneaker%')
             or ($7='accessories' and p.pilot_category='Accessories'))
        and ($2<>'deals' or (${currentOffer}))
        and ($2<>'trending' or pa.buyers>0)
        and ($2<>'new_in' or published.occurred_at is not null)
        and (($8::text is null and $9::text is null) or exists (
          select 1 from shopsure.variants v where v.product_id=p.id and ${availableVariant}
            and ($8 is null or lower(v.colour)=lower($8)) and ($9 is null or lower(v.size)=lower($9))
        ))
    ), cursor as (select score,id from ranked where id=$10::uuid),
    page as materialized (
      select * from ranked where $10::uuid is null or (score,id)<(select score,id from cursor)
      order by score desc,id desc limit $11
    )
    select p.*,${variants} as variants from page p order by score desc,id desc
  `,
    [
      customerId,
      options.tab,
      profile.fixture_enabled,
      profile.interests,
      options.category ?? null,
      options.max_price_minor ?? null,
      options.interest ?? null,
      options.colour ?? null,
      options.size ?? null,
      options.after ?? null,
      pageSize + 1,
    ],
  );
  return {
    items: rows.slice(0, pageSize).map((row) => publicProduct(row)),
    next: rows.length > pageSize ? rows[pageSize - 1].id : null,
  };
}

export function registerTrends(
  app,
  {
    pool,
    identity,
    json,
    validated,
    origin,
    marketplaceTrends,
    qaMarketplace,
    taxonomy = false,
  },
) {
  app.get("/product-preview.css", (c) => {
    c.header("Content-Type", "text/css; charset=utf-8");
    c.header("Cache-Control", "public, max-age=3600");
    return c.body(`
      :root{color-scheme:light dark;--brand:#09694e;--ink:#172720;--paper:#fff}
      @media(prefers-color-scheme:dark){:root{--brand:#8ad9b6;--ink:#f2faf6;--paper:#101b16}}
      body{font:1rem/1.5 system-ui,sans-serif;background:var(--paper);color:var(--ink);max-width:60rem;margin:auto;padding:1.25rem}
      header{font-size:1.5rem;font-weight:750;color:var(--brand);margin-bottom:1.25rem}
      main{display:grid;gap:1.5rem;align-items:center}
      img{width:100%;max-height:55vh;object-fit:contain}
      h1{font-size:clamp(1.5rem,4vw,2.5rem);line-height:1.15;overflow-wrap:anywhere;margin:0 0 .5rem}
      strong{font-size:1.25rem}a{display:block;text-align:center;background:var(--brand);color:var(--paper);padding:1rem;text-decoration:none;font-weight:650;border-radius:2rem}
      @media(min-width:44rem){main{grid-template-columns:1fr 1fr;gap:3rem}img{max-height:78vh}}
    `);
  });
  app.get("/product/:id", async (c) => {
    const id = validated(z.uuid(), c.req.param("id"));
    const {
      rows: [product],
    } = await pool.query(
      `select p.name,p.image_key,${customerPriceMinorSql} as price_minor from shopsure.products p
       where p.id=$1 and ${eligible}`,
      [id],
    );
    if (!product) throw new HttpError(404, "not_found");
    const url = new URL("/product/" + id, origin).href;
    const image = new URL(
      "/media/" + encodeURIComponent(product.image_key) + "/main",
      origin,
    ).href;
    c.header(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'",
    );
    c.header("Cache-Control", "no-cache");
    return c.html(
      productPage(
        product.name,
        image,
        url,
        id,
        !qaMarketplace,
        product.price_minor,
      ),
    );
  });
  const path = "/api/trends";
  const interests = z
    .array(interest)
    .max(chips.length)
    .refine((value) => new Set(value).size === value.length);
  let reads = 0;

  async function read(operation) {
    if (reads >= 4 || pool.waitingCount > 0) {
      const error = new HttpError(503, "trends_busy");
      error.retryAfter = 1;
      throw error;
    }
    reads++;
    try {
      return await operation();
    } catch (error) {
      if (error.code !== "57014") throw error;
      const timeout = new HttpError(503, "trends_timeout");
      timeout.retryAfter = 1;
      throw timeout;
    } finally {
      reads--;
    }
  }

  const timed = async (db, run) => {
    await db.query("set local statement_timeout = '900ms'");
    return run(db);
  };
  const customer = async (c) => (await identity(c, ["customer"])).userId;
  const optionalCustomer = async (c) => {
    if (!c.req.header("cookie")) return null;
    try {
      return await customer(c);
    } catch (error) {
      if (error.status === 401 || error.status === 403) return null;
      throw error;
    }
  };
  function privateResponse(c) {
    c.header("Cache-Control", "private, no-store");
  }

  app.get(path + "/outfits/:id", async (c) => {
    privateResponse(c);
    const outfitId = validated(z.uuid(), c.req.param("id"));
    const [look] = await read(() =>
      transaction(pool, (db) =>
        timed(db, () =>
          readOutfits(db, { fixture_enabled: false }, null, { outfitId }),
        ),
      ),
    );
    if (!look) throw new HttpError(404, "outfit_not_found");
    return c.json(look);
  });

  app.get(path + "/feed", async (c) => {
    privateResponse(c);
    const query = validated(
      taxonomy
        ? filter.extend({
            category: z.string().trim().min(2).max(48).optional(),
          })
        : filter,
      c.req.query(),
    );
    return c.json(
      await read(async () => {
        const id = await optionalCustomer(c);
        const load = async (db) =>
          timed(db, async () => {
            const profile = await readProfile(db, id);
            if (marketplaceTrends) profile.fixture_enabled = false;
            const feed = await readRanked(
              db,
              id,
              id || !query.interests
                ? profile
                : { ...profile, interests: query.interests },
              query,
            );
            const outfits =
              !query.after && query.tab === "outfits"
                ? await readOutfits(db, profile, id)
                : [];
            return { ...feed, outfits, interests: chips };
          });
        return id
          ? customerTransaction(pool, id, load)
          : transaction(pool, load);
      }),
    );
  });

  app.get(path + "/similar/:id", async (c) => {
    const id = validated(z.uuid(), c.req.param("id"));
    return c.json(
      await read(() =>
        transaction(pool, (db) =>
          timed(db, async () => {
            const {
              rows: [feature],
            } = await db.query(
              "select to_regclass('shopsure.visual_product_embeddings') is not null as available",
            );
            const vectorJoins = feature.available
              ? `
        left join shopsure.visual_product_embeddings source on source.product_id=anchor.id
          and source.cover_key=anchor.image_key and source.model=$2
        left join shopsure.visual_product_embeddings target on target.product_id=p.id
          and target.cover_key=p.image_key and target.model=source.model
      `
              : "";
            const { rows } = await db.query(
              `
        select ${publicFields},${variants} as variants from shopsure.products p
        join shopsure.products anchor on anchor.id=$1 and anchor.active
        left join shopsure.trends_media media on media.photo_key::text=p.image_key
      left join shopsure.trends_product_details d on d.product_id=p.id
        left join shopsure.trends_product_details a on a.product_id=anchor.id
        ${vectorJoins}
        where ${eligible} and p.id<>anchor.id
          and (p.pilot_category=anchor.pilot_category or d.tags && a.tags ${feature.available ? "or target.embedding is not null" : ""})
        order by ${feature.available ? "(target.embedding operator(public.<=>) source.embedding) nulls last," : ""}
          (p.pilot_category is not distinct from anchor.pilot_category) desc,
          abs((p.base_minor+p.markup_minor)-(anchor.base_minor+anchor.markup_minor)),p.id limit 12
      `,
              feature.available ? [id, visualModel] : [id],
            );
            return { items: rows.map((row) => publicProduct(row)) };
          }),
        ),
      ),
    );
  });

  app.get(path + "/outfits/:id/photo", async (c) => {
    const outfit = validated(z.uuid(), c.req.param("id"));
    const {
      rows: [row],
    } = await read(() =>
      transaction(pool, (db) =>
        timed(db, () =>
          db.query(
            `select image from shopsure.trends_outfits o where id=$1 and published and ${outfitNotArchived} and (not $2 or not fixture_only)`,
            [outfit, Boolean(marketplaceTrends)],
          ),
        ),
      ),
    );
    const image = row?.image;
    if (!image) throw new HttpError(404, "not_found");
    return c.body(image, 200, {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
  });

  app.get(path + "/preferences", async (c) => {
    privateResponse(c);
    const id = await customer(c);
    return c.json(
      await customerTransaction(pool, id, async (db) => {
        const profile = await readProfile(db, id);
        if (marketplaceTrends) profile.fixture_enabled = false;
        const { rows } = await db.query(
          "select product_id,preference from shopsure.trends_feedback where customer_id=$1 order by updated_at desc,product_id limit 200",
          [id],
        );
        const saved = await readOutfits(db, profile, id, { saved: true });
        return {
          interests: profile.interests,
          saved_looks: saved.map(({ id }) => id),
          outfits: saved,
          feedback: Object.fromEntries(
            rows.map(({ product_id, preference }) => [product_id, preference]),
          ),
        };
      }),
    );
  });

  app.put(path + "/preferences", async (c) => {
    const id = await customer(c);
    const next = await json(
      c,
      z.strictObject({ interests, reset: z.boolean().optional() }),
    );
    return c.json(
      await customerTransaction(pool, id, async (db) => {
        await db.query(
          `insert into shopsure.trends_profiles(customer_id,interests) values ($1,$2)
         on conflict(customer_id) do update set interests=excluded.interests`,
          [id, next.interests],
        );
        if (next.reset)
          await db.query(
            "delete from shopsure.trends_feedback where customer_id=$1",
            [id],
          );
        return { interests: next.interests };
      }),
    );
  });

  async function boundCustomerChanges(db, id) {
    await db.query("select pg_advisory_xact_lock(34151,hashtext($1))", [id]);
  }

  app.put(path + "/feedback/:id", async (c) => {
    const id = await customer(c);
    const product = validated(z.uuid(), c.req.param("id"));
    const { feedback } = await json(
      c,
      z.strictObject({ feedback: z.enum(["more", "hide"]).nullable() }),
    );
    await customerTransaction(pool, id, async (db) => {
      await boundCustomerChanges(db, id);
      if (!feedback) {
        await db.query(
          "delete from shopsure.trends_feedback where customer_id=$1 and product_id=$2",
          [id, product],
        );
        return;
      }
      await db.query(
        `insert into shopsure.trends_feedback(customer_id,product_id,preference)
         select $1,id,$3 from shopsure.products where id=$2 and active
         on conflict(customer_id,product_id) do update set preference=excluded.preference,
           updated_at=statement_timestamp() where trends_feedback.preference<>excluded.preference`,
        [id, product, feedback],
      );
      await db.query(
        `delete from shopsure.trends_feedback where customer_id=$1 and product_id in (
           select product_id from shopsure.trends_feedback where customer_id=$1
           order by updated_at desc,product_id offset 200
         )`,
        [id],
      );
    });
    return c.json({ feedback });
  });

  app.put(path + "/looks/:id", async (c) => {
    const id = await customer(c);
    const outfit = validated(z.uuid(), c.req.param("id"));
    const { saved } = await json(c, z.strictObject({ saved: z.boolean() }));
    await customerTransaction(pool, id, async (db) => {
      await boundCustomerChanges(db, id);
      if (!saved) {
        await db.query(
          "delete from shopsure.trends_saved_outfits where customer_id=$1 and outfit_id=$2",
          [id, outfit],
        );
        return;
      }
      const profile = await readProfile(db, id);
      if (marketplaceTrends) profile.fixture_enabled = false;
      const result = await db.query(
        `insert into shopsure.trends_saved_outfits(customer_id,outfit_id)
         select $1,id from shopsure.trends_outfits o where id=$2 and published and ${outfitNotArchived} and (not fixture_only or $3)
         and (exists(select 1 from shopsure.trends_saved_outfits where customer_id=$1 and outfit_id=$2)
           or (select count(*) from shopsure.trends_saved_outfits where customer_id=$1)<20)
         on conflict do nothing returning outfit_id`,
        [id, outfit, profile.fixture_enabled],
      );
      if (result.rowCount) return;
      const prior = await db.query(
        "select 1 from shopsure.trends_saved_outfits where customer_id=$1 and outfit_id=$2",
        [id, outfit],
      );
      if (!prior.rowCount) throw new HttpError(409, "trends_look_unavailable");
    });
    return c.json({ saved });
  });
}
