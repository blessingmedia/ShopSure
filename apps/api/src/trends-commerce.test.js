import test from "node:test";
import assert from "node:assert/strict";
import { Hono } from "hono";
import { registerTrends } from "./trends.js";
import { readCheckoutCart } from "./commerce.js";

test("share page escapes catalogue text and uses the configured public origin", async () => {
  const app = new Hono();
  const id = "ff221222-5300-4000-8000-000200000007";
  registerTrends(app, {
    pool: {
      query: async () => ({
        rows: [
          {
            name: "<script>alert(1)</script>",
            image_key: "cover",
            price_minor: 2450,
          },
        ],
      }),
    },
    origin: "https://shop.example",
    marketplaceTrends: true,
    validated: (schema, value) => schema.parse(value),
  });
  const response = await app.request("/product/" + id, {
    headers: { host: "wrong.example" },
  });
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.ok(body.includes("https://shop.example/media/cover/main"));
  assert.ok(body.includes("https://shop.example/product/" + id));
  assert.ok(body.includes("US$24.50"));
  assert.doesNotMatch(body, /<script>|wrong.example|pilotci/);
});

test("unified cart computes one subtotal, distinct routes and rejects short stock", async () => {
  const rows = ["a", "a", "b"].map((site, index) => ({
    id: String(index),
    retailer_id: String(index),
    pickup_site_id: site,
    active: true,
    quantity: 2,
    stock: 2,
    unit_minor: 125,
  }));
  const db = { query: async () => ({ rows }) };
  const cart = await readCheckoutCart(db, "customer", false, undefined, true);
  assert.equal(cart.subtotal, 750);
  assert.deepEqual(cart.origins, ["a", "b"]);
  await assert.rejects(readCheckoutCart(db, "customer"));
  rows[2].stock = 1;
  await assert.rejects(
    readCheckoutCart(db, "customer", false, undefined, true),
  );
});
