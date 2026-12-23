import { catalogue } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

export const normalizeSearch = (query = "") =>
  query.trim().replace(/\s+/g, " ").toLowerCase();

const searchPageLimit = 24;
const searchVariantLimit = 128;
const maxActive = 4;
const maxWaiters = 16;
const maxMissesPerSecond = 24;
const maxRequestsPerSecond = 120;
const maxCacheEntries = 128;
const maxResponseBytes = 128 * 1024;
const ttlMs = 10_000;

function retryable(status, code) {
  const error = new HttpError(status, code);
  error.retryAfter = 1;
  return error;
}

export function createCatalogueSearch(pool, clock = () => performance.now()) {
  const cache = new Map();
  const inFlight = new Map();
  const firstPages = new Map();
  const catalogueRequests = new Map();
  const durations = [];
  const stats = { queries: 0, hits: 0, joined: 0, rejected: 0, timeouts: 0 };
  let tokens = maxMissesPerSecond;
  let requestTokens = maxRequestsPerSecond;
  let lastRefill = clock();
  let catalogueActive = 0;
  let catalogueRejected = 0;
  let generation = 0;

  function timedRead(options) {
    return transaction(pool, async (client) => {
      await client.query("set local statement_timeout = '750ms'");
      if (!options.categoriesOnly) return catalogue(client, options);
      const { rows } = await client.query(
        `select distinct p.pilot_category from shopsure.products p
         where p.active and p.pilot_category is not null and exists (
           select 1 from shopsure.variants v where v.product_id = p.id and v.stock > 0
             and (not p.requires_size or nullif(trim(v.size),'') is not null)
         )`,
        [],
      );
      return rows;
    });
  }

  async function readCatalogue(options) {
    const { limit, after, id, category, categoriesOnly, includeCategory } =
      options;
    const sharePage =
      categoriesOnly ||
      (!after && !id && limit >= 1 && limit <= searchPageLimit);
    const pageKey = categoriesOnly
      ? "categories"
      : `page:${limit}:${category ?? ""}:${Boolean(includeCategory)}`;
    const shareKey = sharePage ? pageKey : id;
    if (sharePage) {
      const saved = firstPages.get(shareKey);
      if (saved?.expiresAt > clock()) return saved.rows;
      firstPages.delete(shareKey);
    }
    const pending = catalogueRequests.get(shareKey);
    if (pending?.generation === generation && pending.waiters < maxWaiters) {
      pending.waiters++;
      return pending.promise;
    }
    if (catalogueActive >= maxActive || pool.waitingCount > 0 || pending) {
      catalogueRejected++;
      throw retryable(503, "catalogue_busy");
    }
    catalogueActive++;
    const readGeneration = generation;
    const promise = timedRead(options)
      .then((rows) => {
        if (
          sharePage &&
          readGeneration === generation &&
          Buffer.byteLength(JSON.stringify(rows)) <= maxResponseBytes
        ) {
          firstPages.set(shareKey, { rows, expiresAt: clock() + 5000 });
        }
        return rows;
      })
      .catch((error) => {
        if (error.code === "57014") throw retryable(503, "catalogue_timeout");
        throw error;
      })
      .finally(() => {
        catalogueActive--;
        if (shareKey) catalogueRequests.delete(shareKey);
      });
    if (shareKey) {
      catalogueRequests.set(shareKey, { promise, waiters: 0, generation });
    }
    return promise;
  }

  async function read(options) {
    const query = normalizeSearch(options.query);
    const limit = options.limit ?? 12;
    if (
      (query.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < 2 ||
      limit > searchPageLimit ||
      /\p{Cc}/u.test(query)
    ) {
      throw new HttpError(400, "invalid_search");
    }
    const key = JSON.stringify([
      query,
      limit,
      options.after ?? null,
      options.category ?? null,
    ]);
    const now = clock();
    const seconds = (now - lastRefill) / 1000;
    tokens = Math.min(
      maxMissesPerSecond,
      tokens + seconds * maxMissesPerSecond,
    );
    requestTokens = Math.min(
      maxRequestsPerSecond,
      requestTokens + seconds * maxRequestsPerSecond,
    );
    lastRefill = now;
    if (requestTokens < 1) {
      stats.rejected++;
      throw retryable(429, "search_busy");
    }
    requestTokens--;
    const saved = cache.get(key);
    if (saved?.expiresAt > now) {
      stats.hits++;
      return saved.body;
    }
    cache.delete(key);
    const pending = inFlight.get(key);
    if (pending?.generation === generation && pending.waiters < maxWaiters) {
      pending.waiters++;
      stats.joined++;
      return pending.promise;
    }
    if (
      pending ||
      inFlight.size >= maxActive ||
      tokens < 1 ||
      pool.waitingCount > 0
    ) {
      stats.rejected++;
      throw retryable(429, "search_busy");
    }
    tokens--;
    stats.queries++;
    const readGeneration = generation;
    const promise = timedRead({
      query,
      limit,
      after: options.after,
      category: options.category,
      variantLimit: searchVariantLimit,
    })
      .then((rows) => {
        const body = JSON.stringify(rows);
        if (Buffer.byteLength(body) > maxResponseBytes) {
          throw new HttpError(503, "search_response_too_large");
        }
        if (readGeneration === generation) {
          if (cache.size >= maxCacheEntries)
            cache.delete(cache.keys().next().value);
          cache.set(key, { body, expiresAt: clock() + ttlMs });
        }
        return body;
      })
      .catch((error) => {
        if (error.code === "57014") {
          stats.timeouts++;
          throw retryable(503, "search_timeout");
        }
        throw error;
      })
      .finally(() => {
        inFlight.delete(key);
        if (durations.length === 128) durations.shift();
        durations.push(Math.round(clock() - now));
      });
    inFlight.set(key, { promise, waiters: 0, generation });
    return promise;
  }

  return {
    read,
    readCatalogue,
    invalidate() {
      generation++;
      cache.clear();
      firstPages.clear();
    },
    metrics: () => {
      const sorted = durations.toSorted((a, b) => a - b);
      const percentile = (p) => sorted[Math.ceil(sorted.length * p) - 1];
      return {
        ...stats,
        active: inFlight.size,
        cacheEntries: cache.size,
        catalogueActive,
        catalogueRejected,
        recentDatabaseReads: sorted.length,
        p50Ms: percentile(0.5),
        p95Ms: percentile(0.95),
        p99Ms: percentile(0.99),
      };
    },
  };
}
