import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createVisualEmbedder,
  createVisualSearch,
  visualModel,
} from "../src/visual-search.js";

const config = {
  VISUAL_EMBEDDER_URL: "http://visual-embedder:8000",
  VISUAL_EMBEDDER_TOKEN: "test-fixture-only",
  VISUAL_SEARCH_MIN_SIMILARITY: 0.65,
};
const pixels = Uint8Array.of(1, 2, 3);
const embedding = [1, ...Array(511).fill(0)];

test("only a normalized vector from the pinned model enters search", async () => {
  const embed = createVisualEmbedder(config, async (url, options) => {
    assert.equal(url.href, "http://visual-embedder:8000/embed");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.Authorization, "Bearer test-fixture-only");
    assert.equal(options.body, pixels);
    return Response.json({ model: visualModel, embedding });
  });
  assert.deepEqual(await embed(pixels), {
    model: visualModel,
    vector: JSON.stringify(embedding),
  });
  for (const candidate of [
    { model: "another-model", embedding },
    { model: visualModel, embedding: [1] },
    { model: visualModel, embedding: Array(512).fill(1) },
  ]) {
    const invalid = createVisualEmbedder(config, async () =>
      Response.json(candidate),
    );
    await assert.rejects(invalid(pixels), {
      code: "visual_search_unavailable",
    });
  }
});

test("search limits requests, uses the cutoff and preserves rank during catalogue hydration", async () => {
  const calls = [];
  const db = {
    async query(sql, args) {
      calls.push([sql, args]);
      if (sql.includes("visual_product_embeddings"))
        return { rows: [{ id: "b" }, { id: "a" }] };
      if (sql.includes("with page"))
        return {
          rows: [{ id: args[2], variants: [{ inStock: args[2] === "b" }] }],
        };
      return { rows: [] };
    },
    release() {},
  };
  const embed = async () => ({
    model: visualModel,
    vector: JSON.stringify(embedding),
  });
  const search = createVisualSearch({ connect: async () => db }, config, {
    embed,
  });
  assert.deepEqual(await search("buyer", pixels), [
    { id: "b", variants: [{ inStock: true }] },
  ]);
  const [query, args] = calls.find(([sql]) =>
    sql.includes("visual_product_embeddings"),
  );
  assert.match(query, /p\.active/);
  assert.match(query, /p\.image_key = e\.cover_key/);
  assert.match(query, /v\.stock > 0/);
  assert.deepEqual(args, [visualModel, JSON.stringify(embedding), 0.65, 8]);
  await assert.rejects(search("buyer", pixels), { code: "visual_search_busy" });
  await assert.rejects(search("another", new Uint8Array()), {
    code: "invalid_search_photo",
  });
});
