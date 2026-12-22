// Supply the extracted reference directory and the reviewed supplemental contact sheet.
// Run as the isolated QA database owner. Credentials belong in the environment.
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { openDatabase, transaction } from "../src/db.js";
import { processImage } from "../src/storage.js";

const [directory, supplementalSheet] = process.argv.slice(2);
const retire = directory === "--retire";
const {
  DATABASE_URL,
  TRENDS_QA_SELLER_EMAIL,
  TRENDS_QA_CUSTOMER_EMAIL,
  TRENDS_QA_COLLECTION_CENTRE,
} = process.env;
if (!DATABASE_URL || new URL(DATABASE_URL).pathname !== "/shopsure_qa")
  throw new Error("The seed requires the isolated shopsure_qa database.");
if (
  ![TRENDS_QA_SELLER_EMAIL, TRENDS_QA_CUSTOMER_EMAIL].every((email) =>
    /^[-a-z0-9.]+@example\.invalid$/.test(email ?? ""),
  ) ||
  TRENDS_QA_SELLER_EMAIL === TRENDS_QA_CUSTOMER_EMAIL
)
  throw new Error(
    "Use distinct preprovisioned synthetic seller and customer accounts.",
  );
if (
  !retire &&
  (!directory || !supplementalSheet || !TRENDS_QA_COLLECTION_CENTRE)
)
  throw new Error(
    "Provide the extracted ZIP, supplemental views, and an open QA collection centre.",
  );

const productSpec = [
  [
    "Ivory oversized shirt",
    1100,
    "Women",
    "Ivory",
    ["S", "M", "L"],
    ["ivory-shirt"],
    0,
    ["minimalist", "casual", "workwear"],
  ],
  [
    "Crescent shoulder bag",
    1700,
    "Bags",
    "Black",
    [null],
    ["crescent-bag"],
    1,
    ["minimalist", "accessories"],
  ],
  [
    "Retro sneakers",
    2800,
    "Shoes",
    "Cream / forest green",
    ["EU 38", "EU 40", "EU 42"],
    ["retro-sneakers-outdoor", "retro-sneakers"],
    3,
    ["streetwear", "casual", "sneakers"],
  ],
  [
    "Relaxed fit tee",
    1900,
    "Men",
    "Olive",
    ["S", "M", "L"],
    ["olive-tee-model", "olive-tee"],
    2,
    ["streetwear", "casual"],
  ],
  [
    "Cream knit top",
    1800,
    "Women",
    "Cream",
    ["S", "M", "L"],
    ["cream-knit-model"],
    5,
    ["minimalist", "casual"],
  ],
  [
    "Tortoiseshell sunglasses",
    1400,
    "Accessories",
    "Tortoiseshell",
    [null],
    ["tortoiseshell-sunglasses"],
    6,
    ["minimalist", "accessories"],
  ],
  [
    "Cargo trousers",
    2400,
    "Men",
    "Cream",
    ["S", "M", "L"],
    ["cream-cargos"],
    4,
    ["streetwear", "casual"],
  ],
];

const fixtureId = (group, n) =>
  `ff221222-5300-4000-8000-${String(group).padStart(4, "0")}${String(n).padStart(8, "0")}`;
const retailerId = fixtureId(1, 1);
const applicationId = fixtureId(1, 2);
const outfitId = fixtureId(1, 3);
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const pool = openDatabase({ DATABASE_URL });

async function catalogueAssets() {
  const manifest = JSON.parse(
    await readFile(join(directory, "manifest.json"), "utf8"),
  );
  const sheet = await readFile(supplementalSheet);
  const sheetMeta = await sharp(sheet).metadata();
  if (sheetMeta.width !== 1060 || sheetMeta.height !== 1484)
    throw new Error("Use the reviewed 1060 × 1484 supplemental image sheet.");
  const rows = [2, 212, 424, 636, 816, 1032, 1247, 1482];
  function extract(row, column) {
    return sharp(sheet)
      .extract({
        left: column === 0 ? 4 : 533,
        top: rows[row] + 3,
        width: column === 0 ? 522 : 521,
        height: rows[row + 1] - rows[row] - 6,
      })
      .png()
      .toBuffer();
  }
  async function supplied(name) {
    const entry = manifest.assets?.[name];
    if (entry?.file !== `photos/${name}.png`)
      throw new Error(`Missing authorized asset ${name}.`);
    const bytes = await readFile(join(directory, entry.file));
    const metadata = await sharp(bytes).metadata();
    if (metadata.width !== entry.width || metadata.height !== entry.height)
      throw new Error(`Asset dimensions do not match ${name}.`);
    return { bytes, width: entry.width, height: entry.height };
  }
  const products = [];
  const sources = new Set();
  for (const [index, spec] of productSpec.entries()) {
    const [, , , , , names, sheetRow] = spec;
    const views = await Promise.all(names.map(supplied));
    const [cover] = views;
    for (let column = 0; views.length < 3; column++)
      views.push({ bytes: await extract(sheetRow, column) });
    const photos = [];
    for (const [position, view] of views.entries()) {
      const sourceDigest = digest(view.bytes);
      if (sources.has(sourceDigest))
        throw new Error("A duplicate image is present in the fixture.");
      sources.add(sourceDigest);
      const output = await processImage(view.bytes, "image/png");
      photos.push({
        ...output,
        digest: digest(output.main),
        key: fixtureId(20 + position, index + 1),
      });
    }
    products.push({
      id: fixtureId(2, index + 1),
      rank: index + 1,
      width: cover.width,
      height: cover.height,
      spec,
      photos,
    });
  }
  const look = await supplied("complete-look");
  const hero = await sharp(look.bytes)
    .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true });
  return { products, hero };
}

try {
  const assets = retire ? null : await catalogueAssets();
  const outcome = await transaction(pool, async (db) => {
    const {
      rows: [context],
    } = await db.query(
      "select current_database() as database, current_user as role",
    );
    if (context.database !== "shopsure_qa" || context.role !== "qa_owner")
      throw new Error("The isolated QA owner identity is required.");
    await db.query("select pg_advisory_xact_lock(221222,950)");
    const { rows: identities } = await db.query(
      `select u.id,u.email from shopsure_auth."user" u join shopsure.memberships m on m.user_id=u.id
       where u.email=any($1) and m.role='customer'`,
      [[TRENDS_QA_SELLER_EMAIL, TRENDS_QA_CUSTOMER_EMAIL]],
    );
    const seller = identities.find(
      (user) => user.email === TRENDS_QA_SELLER_EMAIL,
    );
    const shopper = identities.find(
      (user) => user.email === TRENDS_QA_CUSTOMER_EMAIL,
    );
    if (!seller || !shopper)
      throw new Error("Synthetic identities must be provisioned first.");
    const {
      rows: [application],
    } = await db.query(
      "select id,retailer_id,status from shopsure.retailer_applications where user_id=$1 for update",
      [seller.id],
    );
    if (
      application &&
      (application.id !== applicationId ||
        application.retailer_id !== retailerId ||
        application.status !== "approved")
    )
      throw new Error(
        "The synthetic seller already owns a different application.",
      );
    const {
      rows: [existingShop],
    } = await db.query(
      "select display_name,pilot_suspended from shopsure.retailers where id=$1 for update",
      [retailerId],
    );
    if (
      existingShop &&
      (!application ||
        existingShop.display_name !== "Trends Synthetic QA" ||
        existingShop.pilot_suspended)
    )
      throw new Error(
        "The QA shop identity conflicts with an existing shop or policy.",
      );
    const productIds = productSpec.map((_, index) => fixtureId(2, index + 1));
    if (retire) {
      await db.query(
        "update shopsure.trends_outfits set published=false where id=$1 and fixture_only",
        [outfitId],
      );
      await db.query(
        `update shopsure.products set active=false,pilot_review_state='withdrawn'
         where retailer_id=$1 and id=any($2::uuid[]) and active`,
        [retailerId, productIds],
      );
      await db.query(
        "update shopsure.trends_profiles set fixture_enabled=false where customer_id=$1",
        [shopper.id],
      );
      return { retired: true };
    }
    if (!existingShop) {
      const centre = await db.query(
        "select 1 from shopsure.pickup_sites where id=$1 and pilot_open",
        [TRENDS_QA_COLLECTION_CENTRE],
      );
      if (!centre.rowCount)
        throw new Error(
          "The synthetic seller needs an open QA collection centre.",
        );
      await db.query(
        "insert into shopsure.retailers(id,display_name,pickup_site_id) values ($1,'Trends Synthetic QA',$2)",
        [retailerId, TRENDS_QA_COLLECTION_CENTRE],
      );
      await db.query(
        `insert into shopsure.retailer_applications(id,user_id,shop_name,legal_name,status,retailer_id,revision)
         values ($1,$2,'Trends Synthetic QA','Synthetic Trends QA owner','approved',$3,$4)`,
        [applicationId, seller.id, retailerId, randomUUID()],
      );
    }
    let created = 0;
    for (const product of assets.products) {
      const { id, rank, width, height, spec, photos } = product;
      const [name, price, category, colour, sizes, , , tags] = spec;
      const existing = await db.query(
        "select retailer_id,pilot_catalogue from shopsure.products where id=$1 for update",
        [id],
      );
      if (existing.rowCount) {
        if (
          existing.rows[0].retailer_id !== retailerId ||
          !existing.rows[0].pilot_catalogue
        )
          throw new Error(
            "A reserved product ID belongs to a different catalogue.",
          );
        continue;
      }
      const revision = randomUUID();
      await db.query(
        `insert into shopsure.products(id,retailer_id,name,requires_size,base_minor,markup_minor,pilot_catalogue,pilot_category,
         pilot_description,pilot_details_revision) values ($1,$2,$3,$4,$5,0,true,$6,$7,$8)`,
        [
          id,
          retailerId,
          name,
          sizes[0] !== null,
          price,
          category,
          "Synthetic ShopSure QA listing. The product and model imagery are generated for verification.",
          revision,
        ],
      );
      for (const [position, size] of sizes.entries()) {
        await db.query(
          "insert into shopsure.variants(id,product_id,size,colour,stock) values ($1,$2,$3,$4,12)",
          [fixtureId(10 + position, rank), id, size, colour],
        );
      }
      for (const [position, photo] of photos.entries()) {
        await db.query(
          "insert into shopsure.pilot_product_photos(key,product_id,digest,position,main,thumb) values ($1,$2,$3,$4,$5,$6)",
          [photo.key, id, photo.digest, position + 1, photo.main, photo.thumb],
        );
      }
      await db.query(
        "insert into shopsure.trends_product_details(product_id,tags,width,height,fixture_rank) values ($1,$2,$3,$4,$5)",
        [id, tags, width, height, rank],
      );
      await db.query(
        "update shopsure.products set pilot_review_state='pending_review',pilot_review_revision=$2 where id=$1",
        [id, revision],
      );
      await db.query(
        "update shopsure.products set active=true,pilot_review_state='published',image_key=$2 where id=$1",
        [id, photos[0].key],
      );
      await db.query(
        "insert into shopsure.audit(actor_id,action,subject_id,pilot_review_revision) values ($1,'pilot_product_published',$2,$3)",
        [seller.id, id, revision],
      );
      created++;
    }
    const itemData = [
      [4, 1, 0.66, 0.3],
      [7, 0, 0.59, 0.59],
      [3, 1, 0.36, 0.91],
    ];
    const look = await db.query(
      `insert into shopsure.trends_outfits(id,title,image,width,height,published,fixture_only)
       values ($1,'Sunlit streetwear',$2,$3,$4,true,true)
       on conflict (id) do nothing returning id`,
      [
        outfitId,
        assets.hero.data,
        assets.hero.info.width,
        assets.hero.info.height,
      ],
    );
    if (look.rowCount) {
      for (const [index, [rank, photo, x, y]] of itemData.entries()) {
        await db.query(
          "insert into shopsure.trends_outfit_items(outfit_id,position,product_id,photo_key,x,y) values ($1,$2,$3,$4,$5,$6)",
          [
            outfitId,
            index + 1,
            fixtureId(2, rank),
            fixtureId(20 + photo, rank),
            x,
            y,
          ],
        );
      }
    }
    await db.query(
      `insert into shopsure.trends_profiles(customer_id,fixture_enabled) values ($1,true)
       on conflict (customer_id) do update set fixture_enabled=true`,
      [shopper.id],
    );
    return {
      products: productSpec.length,
      created,
      existing: productSpec.length - created,
      outfit: outfitId,
    };
  });
  console.log(JSON.stringify(outcome));
} finally {
  await pool.end();
}
