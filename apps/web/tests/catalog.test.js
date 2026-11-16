import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { products } from "../src/data/catalog.js";
import { addLine } from "../src/domain/commerce.js";
const additions = [
  "ivory-coord-set",
  "ochre-weekend-set",
  "slate-polo-set",
  "sky-blue-wrap-suit",
  "royal-check-blazer",
  "classic-sunglasses",
  "buckle-belt",
  "coin-pendant",
];
test("all supplied outfits and new accessories are distinct purchasable listings", () => {
  for (const id of additions) {
    const p = products.find((p) => p.id === id);
    assert.ok(p, `Missing ${id}`);
    assert.ok(Number.isInteger(p.priceCents) && p.priceCents > 0);
    assert.ok(p.variants.some((v) => v.stock > 0));
    assert.ok(p.description.includes("Demo"));
  }
  assert.equal(new Set(products.map((p) => p.id)).size, products.length);
  const skus = products.flatMap((p) => p.variants.map((v) => v.sku));
  assert.equal(new Set(skus).size, skus.length);
});
test("new fashion listings require explicit size and retain the exact SKU", () => {
  for (const id of additions.slice(0, 5).concat("buckle-belt")) {
    const p = products.find((p) => p.id === id);
    assert.ok(p, `Missing ${id}`);
    assert.throws(() => addLine([], p, { color: p.colors[0].name }), /size/i);
    const variant = p.variants.find((v) => v.stock > 0);
    assert.equal(addLine([], p, variant)[0].sku, variant.sku);
  }
});
test("every catalog image resolves to a local asset", () => {
  for (const p of products)
    for (const image of [p.image, ...p.gallery])
      assert.ok(
        existsSync(new URL("../public/assets/" + image, import.meta.url)),
        `${p.id}: ${image}`,
      );
});

test("image manifest reflects the actual bytes and fingerprints served", () => {
  const manifest = JSON.parse(readFileSync(new URL("../src/data/imageManifest.json", import.meta.url), "utf8"));
  assert.deepEqual(manifest.map(p => p.productId).sort(), products.map(p => p.id).sort());
  for (const product of manifest) {
    for (const file of product.files) {
      const bytes = readFileSync(new URL("../public/assets/" + file.file, import.meta.url));
      assert.equal(file.bytes, bytes.length, file.file);
      assert.equal(file.fingerprint, createHash("sha256").update(bytes).digest("hex").slice(0, 12), file.file);
      assert.equal(file.format, "WEBP", file.file);
    }
  }
});
