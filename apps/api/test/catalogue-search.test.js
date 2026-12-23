import assert from "node:assert/strict";
import test from "node:test";
import { createCatalogueSearch } from "../src/catalogue-search.js";

function database(run) {
  return {
    waitingCount: 0,
    async connect() {
      return {
        async query(sql, params) {
          return params ? { rows: await run(params, sql) } : {};
        },
        release() {},
      };
    },
  };
}

test("public pages can expose categories without descriptions or cache mixing", async () => {
  let reads = 0;
  const search = createCatalogueSearch(
    database(async (_params, sql) => {
      reads++;
      assert.doesNotMatch(sql, /pilot_description/);
      return /pilot_category as category/.test(sql)
        ? [{ id: "sample", category: "Bags" }]
        : [{ id: "sample" }];
    }),
  );
  assert.deepEqual(await search.readCatalogue({ limit: 12 }), [
    { id: "sample" },
  ]);
  const options = { limit: 12, includeCategory: true };
  const expected = [{ id: "sample", category: "Bags" }];
  assert.deepEqual(await search.readCatalogue(options), expected);
  assert.deepEqual(await search.readCatalogue(options), expected);
  assert.equal(reads, 2);
});

test("normalizes and coalesces equivalent searches, then expires cached previews", async () => {
  let now = 0;
  let queries = 0;
  const search = createCatalogueSearch(
    database(async (params) => {
      queries++;
      assert.deepEqual(params, [null, "cotton tee", null, 12, 128]);
      return [{ id: "public" }];
    }),
    () => now,
  );
  const first = search.read({ query: " Cotton  Tee " });
  const second = search.read({ query: "cotton tee" });
  assert.equal(await first, await second);
  assert.equal(await search.read({ query: "COTTON TEE" }), await first);
  assert.equal(queries, 1);
  assert.equal(search.metrics().joined, 1);
  assert.equal(search.metrics().hits, 1);
  now = 10_001;
  await search.read({ query: "cotton tee" });
  assert.equal(queries, 2);
});

test("excess work is rejected with backoff and the search lanes recover", async () => {
  const { promise, resolve } = Promise.withResolvers();
  const pool = database(async () => promise);
  const search = createCatalogueSearch(pool);
  const running = ["cotton", "linen", "wool", "silk"].map((query) =>
    search.read({ query }),
  );
  assert.equal(search.metrics().active, 4);
  await assert.rejects(search.read({ query: "shoes" }), {
    status: 429,
    retryAfter: 1,
  });
  resolve([]);
  await Promise.all(running);
  assert.equal(search.metrics().active, 0);
  assert.equal(await search.read({ query: "shoes" }), "[]");
});

test("rejects a rapid stream of distinct cache misses and bounds the response", async () => {
  let now = 0;
  const search = createCatalogueSearch(
    database(async () => []),
    () => now,
  );
  for (let n = 0; n < 24; n++) await search.read({ query: "fixture " + n });
  await assert.rejects(search.read({ query: "another fixture" }), {
    status: 429,
  });
  now = 1000;
  assert.equal(await search.read({ query: "another fixture" }), "[]");
  const oversized = createCatalogueSearch(
    database(async () => [{ name: "x".repeat(132_000) }]),
  );
  await assert.rejects(oversized.read({ query: "product" }), { status: 503 });
  assert.equal(oversized.metrics().cacheEntries, 0);
  const repeated = createCatalogueSearch(
    database(async () => []),
    () => 0,
  );
  for (let n = 0; n < 120; n++) await repeated.read({ query: "cotton tee" });
  await assert.rejects(repeated.read({ query: "cotton tee" }), { status: 429 });
  assert.equal(repeated.metrics().queries, 1);
});

test("bounds catalogue reads independently and shares a small public page", async () => {
  let reads = 0;
  const { promise, resolve } = Promise.withResolvers();
  const search = createCatalogueSearch(
    database(() => {
      reads++;
      return promise;
    }),
  );
  const page = search.readCatalogue({ limit: 12 });
  const duplicate = search.readCatalogue({ limit: 12 });
  const details = ["one", "two", "three"].map((id) =>
    search.readCatalogue({ id, limit: 1 }),
  );
  const sameDetail = search.readCatalogue({ id: "one", limit: 1 });
  await assert.rejects(search.readCatalogue({ id: "four", limit: 1 }), {
    status: 503,
    code: "catalogue_busy",
  });
  resolve([{ id: "fixture" }]);
  await Promise.all([page, duplicate, sameDetail, ...details]);
  await search.readCatalogue({ limit: 12 });
  assert.equal(reads, 4);
  assert.equal(search.metrics().catalogueActive, 0);
  await search.readCatalogue({ id: "one", limit: 1 });
  assert.equal(reads, 5);
});

test("committed catalogue changes expire cached pages and exclude older in-flight results", async () => {
  let name = "Cotton tee";
  const previous = Promise.withResolvers();
  const started = Promise.withResolvers();
  const search = createCatalogueSearch(
    database(async ([, query]) => {
      if (query !== "pending" || name !== "Cotton tee") return [{ name }];
      started.resolve();
      return previous.promise;
    }),
    () => 0,
  );
  const first = { limit: 12 };
  const term = { query: "cotton" };
  const pending = { query: "pending" };
  assert.equal((await search.readCatalogue(first))[0].name, name);
  assert.equal(JSON.parse(await search.read(term))[0].name, name);
  const old = search.read(pending);
  await started.promise;
  name = "Updated cotton tee";
  search.invalidate();
  await assert.rejects(search.read(pending), { status: 429, retryAfter: 1 });
  previous.resolve([{ name: "Cotton tee" }]);
  assert.equal(JSON.parse(await old)[0].name, "Cotton tee");
  assert.equal(JSON.parse(await search.read(pending))[0].name, name);
  assert.equal(JSON.parse(await search.read(term))[0].name, name);
  assert.equal((await search.readCatalogue(first))[0].name, name);
});

test("category discovery shares the bounded catalogue lane and invalidates", async () => {
  let calls = 0;
  const search = createCatalogueSearch(
    database(async (params) => {
      assert.deepEqual(params, []);
      calls++;
      return [{ pilot_category: "Women" }];
    }),
    () => 0,
  );
  const options = { categoriesOnly: true };
  const [first, second] = await Promise.all([
    search.readCatalogue(options),
    search.readCatalogue(options),
  ]);
  assert.deepEqual(first, [{ pilot_category: "Women" }]);
  assert.deepEqual(second, first);
  assert.equal(calls, 1);
  search.invalidate();
  await search.readCatalogue(options);
  assert.equal(calls, 2);
});
