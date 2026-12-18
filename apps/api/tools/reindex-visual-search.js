import { openDatabase } from "../src/db.js";
import { pilotPublicPhoto } from "../src/pilot-catalogue.js";
import { createLocalStorage } from "../src/storage.js";
import { createVisualEmbedder, visualModel } from "../src/visual-search.js";

const config = {
  DATABASE_URL: process.env.DATABASE_URL,
  UPLOAD_ROOT: process.env.UPLOAD_ROOT || "/app/data/uploads",
  VISUAL_EMBEDDER_URL: process.env.VISUAL_EMBEDDER_URL,
  VISUAL_EMBEDDER_TOKEN: process.env.VISUAL_EMBEDDER_TOKEN,
};
if (!config.DATABASE_URL || !config.VISUAL_EMBEDDER_URL || !config.VISUAL_EMBEDDER_TOKEN)
  throw new Error("Configure the indexer database and private visual embedder before indexing.");
const db = openDatabase(config);
const storage = createLocalStorage(config.UPLOAD_ROOT);
const embed = createVisualEmbedder(config);
let indexed = 0;
let failed = 0;
let cursor = null;

try {
  const { rows: [{ gallery }] } = await db.query(
    "select to_regclass('shopsure.pilot_product_photos') is not null as gallery",
  );
  while (true) {
    const { rows } = await db.query(
      `select p.id, p.image_key
       from shopsure.products p
       left join shopsure.visual_product_embeddings e
         on e.product_id = p.id and e.cover_key = p.image_key and e.model = $2
       where p.active and p.image_key is not null and e.product_id is null
         and ($1::uuid is null or p.id > $1)
       order by p.id limit 100`,
      [cursor, visualModel],
    );
    if (!rows.length) break;
    for (const { id, image_key } of rows) {
      cursor = id;
      try {
        const galleryPhoto = gallery && await pilotPublicPhoto(db, image_key, "thumb");
        const image = galleryPhoto || await storage.read(image_key, "thumb");
        const { model, vector } = await embed(image);
        const result = await db.query(
          `insert into shopsure.visual_product_embeddings (product_id, cover_key, model, embedding)
           select id, image_key, $3, $4::public.vector from shopsure.products
             where id = $1 and active and image_key = $2
           on conflict (product_id) do update set cover_key = excluded.cover_key,
             model = excluded.model, embedding = excluded.embedding`,
          [id, image_key, model, vector],
        );
        indexed += result.rowCount;
      } catch {
        failed++;
        console.error("Could not index the current cover for product", id);
      }
    }
  }
  console.log(JSON.stringify({ indexed, failed }));
  if (failed) process.exitCode = 1;
} finally {
  await db.end();
}
