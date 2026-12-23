import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Hono } from "hono";
import { z } from "zod";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";
import { registerPromotions } from "../src/promotions.js";
import { registerTrendsEditor } from "../src/trends-editor.js";
import { createLocalStorage } from "../src/storage.js";

const secret = randomBytes(32).toString("hex");
const productId = "11111111-1111-4111-8111-111111111111";
const foreignProductId = "22222222-2222-4222-8222-222222222222";
const retailerId = "33333333-3333-4333-8333-333333333333";
const outfitId = "44444444-4444-4444-8444-444444444444";
const mediaKey = "55555555-5555-4555-8555-555555555555";
const revA = "66666666-6666-4666-8666-666666666666";
const revB = "77777777-7777-4777-8777-777777777777";

test("storage.read rejects traversal and non-UUID media keys", async () => {
  const root = await mkdtemp(join(tmpdir(), "shopsure-storage-"));
  try {
    const storage = createLocalStorage(root);
    for (const key of ["../secret", "../../etc/passwd", "not-a-uuid", ""]) {
      await assert.rejects(() => storage.read(key, "main"), {
        status: 404,
        code: "not_found",
      });
    }
    await assert.rejects(() => storage.read(mediaKey, "raw"), {
      status: 404,
      code: "not_found",
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("media endpoint hides archived product photos with 404 and checks active=true", async () => {
  const queries = [];
  const config = readConfig({
    NODE_ENV: "test",
    DATABASE_URL: "postgres://fixture:fixture@localhost/fixture",
    BETTER_AUTH_URL: "http://127.0.0.1:3000",
    BETTER_AUTH_SECRET: secret,
    TRUSTED_ORIGINS: "shopsure://",
    PILOT_RETAILER_ENABLED: "true",
    PILOT_CATALOGUE_ENABLED: "true",
  });
  const app = createApp({
    config,
    log: () => {},
    pool: {
      async query(sql, params) {
        queries.push({ sql, params });
        return { rows: [], rowCount: 0 };
      },
      async connect() {
        return this;
      },
      release() {},
    },
  });
  const response = await app.request(`/media/${mediaKey}/thumb`);
  assert.equal(response.status, 404);
  assert.ok(queries.some((q) => q.sql.includes("p.active")));
  assert.ok(queries.some((q) => q.sql.includes("where active and image_key=")));
});

test("promotions reject missing revision, stale revision, foreign product IDs, and zero/no-change prices", async () => {
  const currentRows = [
    {
      id: productId,
      name: "Shirt",
      version: "100",
      price_minor: 100,
      discount_percent: null,
      previous_minor: null,
    },
    {
      id: "88888888-8888-4888-8888-888888888888",
      name: "Pin",
      version: "101",
      price_minor: 1,
      discount_percent: null,
      previous_minor: null,
    },
  ];
  const digest = createHash("sha256").update(retailerId);
  for (const row of currentRows) digest.update(JSON.stringify(row));
  const currentRevision = digest.digest("hex");

  const pool = {
    async connect() {
      return this;
    },
    release() {},
    async query(sql) {
      if (/^(begin|commit|rollback)$/i.test(sql.trim())) {
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes("from shopsure.retailer_applications")) {
        return { rows: [{ retailer_id: retailerId }], rowCount: 1 };
      }
      if (sql.includes("from shopsure.retailers")) {
        return {
          rows: [{ id: retailerId, pilot_suspended: false }],
          rowCount: 1,
        };
      }
      if (sql.includes("pg_catalog.pg_attribute")) {
        return { rows: [{ "?column?": 1 }], rowCount: 1 };
      }
      if (sql.includes("from shopsure.products p where")) {
        return { rows: currentRows, rowCount: currentRows.length };
      }
      if (sql.startsWith("with changed as")) {
        assert.fail("Unexpected promotion write on invalid request");
      }
      return { rows: [], rowCount: 0 };
    },
  };
  const app = new Hono();
  app.onError((error, c) => {
    if (error.status) return c.json({ error: error.code }, error.status);
    throw error;
  });
  registerPromotions(app, {
    pool,
    identity: async () => ({ role: "customer", userId: "seller-1" }),
    json: async (c, schema) => schema.parse(await c.req.json()),
    invalidate() {},
  });
  const put = (body) =>
    app.request("/api/retailer/promotions", {
      method: "PUT",
      body: JSON.stringify(body),
    });

  // Missing revision (older app client)
  const missing = await put({ scope: "all", percent: 10 });
  assert.equal(missing.status, 409);
  assert.equal((await missing.json()).error, "promotion_refresh_required");

  // Stale revision
  const stale = await put({
    scope: "all",
    percent: 10,
    revision: "a".repeat(64),
  });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).error, "promotion_products_changed");

  // Foreign product ID in selection
  const foreign = await put({
    scope: "selected",
    percent: 10,
    revision: currentRevision,
    product_ids: [productId, foreignProductId],
  });
  assert.equal(foreign.status, 409);
  assert.equal((await foreign.json()).error, "promotion_products_changed");

  // 1 cent item discounted by 10% rounds back to 1 cent -> rejected
  const tooSmall = await put({
    scope: "all",
    percent: 10,
    revision: currentRevision,
  });
  assert.equal(tooSmall.status, 409);
  assert.equal((await tooSmall.json()).error, "promotion_amount_too_small");
});

test("trends editor rejects stale revisions and edits to archived or published outfits", async () => {
  let stored = {
    id: outfitId,
    title: "Look",
    retailer_id: retailerId,
    revision: revA,
    published: false,
    archived_at: null,
    width: 600,
    height: 800,
    updated_at: new Date(),
  };
  const pool = {
    async connect() {
      return this;
    },
    release() {},
    async query(sql) {
      if (/^(begin|commit|rollback)$/i.test(sql.trim())) {
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes("from shopsure.retailer_applications")) {
        return { rows: [{ retailer_id: retailerId }], rowCount: 1 };
      }
      if (sql.includes("from shopsure.retailers")) {
        return {
          rows: [{ id: retailerId, pilot_suspended: false }],
          rowCount: 1,
        };
      }
      if (sql.includes("from shopsure.trends_outfits where id=")) {
        return { rows: [stored], rowCount: 1 };
      }
      if (
        sql.startsWith("delete") ||
        sql.startsWith("insert") ||
        sql.startsWith("update")
      ) {
        assert.fail("Unexpected mutation on rejected outfit edit: " + sql);
      }
      return { rows: [], rowCount: 0 };
    },
  };
  const app = new Hono();
  app.onError((error, c) => {
    if (error.status) return c.json({ error: error.code }, error.status);
    throw error;
  });
  registerTrendsEditor(app, {
    pool,
    identity: async () => ({ role: "customer", userId: "seller-1" }),
    json: async (c, schema) => schema.parse(await c.req.json()),
    validated: (schema, value) => schema.parse(value),
    marketplaceTrends: true,
    qaMarketplace: false,
  });

  const edit = (revision) =>
    app.request(`/api/trends/editor/outfits/${outfitId}`, {
      method: "PUT",
      body: JSON.stringify({ title: "Updated", revision, items: [] }),
    });

  // Stale revision rejected
  const stale = await edit(revB);
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).error, "trends_outfit_changed");

  // Published outfit rejected
  stored = { ...stored, published: true };
  const pub = await edit(revA);
  assert.equal(pub.status, 409);
  assert.equal((await pub.json()).error, "trends_outfit_not_editable");

  // Archived outfit rejected
  stored = { ...stored, published: false, archived_at: new Date() };
  const arch = await edit(revA);
  assert.equal(arch.status, 409);
  assert.equal((await arch.json()).error, "trends_outfit_not_editable");
});
