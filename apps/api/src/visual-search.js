import { catalogue } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

export const maxQueryPhotoBytes = 256 * 1024;
const maxMatches = 8;
export const visualModel = "clip-vit-b32-onnx-q8-583fd111";
const dimensions = 512;
const maxActive = 2;
const cooldownMs = 2500;

export function createVisualEmbedder(config, fetcher = fetch) {
  return async (image, signal) => {
    if (!config.VISUAL_EMBEDDER_URL || !config.VISUAL_EMBEDDER_TOKEN)
      throw new HttpError(503, "visual_search_unavailable");
    const deadline = AbortSignal.timeout(7000);
    let response;
    let result;
    try {
      response = await fetcher(new URL("/embed", config.VISUAL_EMBEDDER_URL), {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + config.VISUAL_EMBEDDER_TOKEN,
          "Content-Type": "application/octet-stream",
        },
        body: image,
        signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
      });
      if (response.ok) result = await response.json();
    } catch {
      throw new HttpError(503, "visual_search_unavailable");
    }
    if (response.status === 422)
      throw new HttpError(422, "invalid_search_photo");
    if (response.status === 429) throw new HttpError(429, "visual_search_busy");
    const vector = result?.embedding;
    if (
      result?.model !== visualModel ||
      !Array.isArray(vector) ||
      vector.length !== dimensions ||
      !vector.every(
        (value) => Number.isFinite(value) && Math.abs(value) <= 1,
      ) ||
      Math.abs(vector.reduce((sum, value) => sum + value * value, 0) - 1) > 0.01
    ) {
      throw new HttpError(503, "visual_search_unavailable");
    }
    return { model: visualModel, vector: JSON.stringify(vector) };
  };
}

export function createVisualSearch(
  pool,
  config,
  { includeDetails = false, embed = createVisualEmbedder(config) } = {},
) {
  let active = 0;
  const activeAccounts = new Set();
  const recentlySearched = new Map();

  return async (userId, image, signal) => {
    if (!image.byteLength || image.byteLength > maxQueryPhotoBytes)
      throw new HttpError(400, "invalid_search_photo");
    const now = performance.now();
    if (
      active >= maxActive ||
      activeAccounts.has(userId) ||
      (recentlySearched.get(userId) ?? -Infinity) + cooldownMs > now
    ) {
      const error = new HttpError(429, "visual_search_busy");
      error.retryAfter = 3;
      throw error;
    }
    recentlySearched.delete(userId);
    if (recentlySearched.size >= 256)
      recentlySearched.delete(recentlySearched.keys().next().value);
    recentlySearched.set(userId, now);
    activeAccounts.add(userId);
    active++;
    try {
      const { model, vector } = await embed(image, signal);
      return await transaction(pool, async (db) => {
        await db.query(
          "set transaction isolation level repeatable read read only",
        );
        await db.query("set local statement_timeout = '1500ms'");
        const { rows } = await db.query(
          `select p.id
           from shopsure.visual_product_embeddings e
           join shopsure.products p on p.id = e.product_id and p.image_key = e.cover_key
           where p.active and e.model = $1
             and exists (
               select 1 from shopsure.variants v
               where v.product_id = p.id and v.stock > 0
                 and (not p.requires_size or nullif(trim(v.size), '') is not null)
             )
             and 1 - (e.embedding <=> $2::public.vector) >= $3
           order by e.embedding <=> $2::public.vector, p.id
           limit $4`,
          [model, vector, config.VISUAL_SEARCH_MIN_SIMILARITY, maxMatches],
        );
        const products = [];
        for (const { id } of rows) {
          const [product] = await catalogue(db, {
            id,
            limit: 1,
            variantLimit: 128,
            includeDetails,
          });
          if (product?.variants?.some((variant) => variant.inStock))
            products.push(product);
        }
        return products;
      });
    } catch (error) {
      if (["42P01", "42704", "57014"].includes(error.code))
        throw new HttpError(503, "visual_search_unavailable");
      throw error;
    } finally {
      active--;
      activeAccounts.delete(userId);
    }
  };
}
