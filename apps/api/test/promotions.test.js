import { test } from "node:test";
import assert from "node:assert/strict";
import { promotionInput } from "../src/promotions.js";
const id = "0db9c874-99e2-4d56-9882-30ff93bac06e";
const revision = "a".repeat(64);
test("promotion scope and pricing come only from a valid command", () => {
  for (const input of [
    { scope: "all", percent: 1.5 },
    { scope: "all", percent: -1 },
    { scope: "all", percent: 91 },
    { scope: "all", percent: 10, retailer_id: id },
    { scope: "all", percent: 10, product_ids: [id] },
    { scope: "selected", percent: 1, product_ids: [id, id.toUpperCase()] },
    { scope: "selected", percent: 1, product_ids: [] },
    { scope: "selected", percent: 1, price_minor: 10, product_ids: [id] },
  ])
    assert.equal(
      promotionInput.safeParse({ ...input, revision }).success,
      false,
    );
  for (const percent of [0, 5, 90]) {
    assert.equal(
      promotionInput.safeParse({ scope: "all", percent, revision }).success,
      true,
    );
    assert.equal(
      promotionInput.safeParse({
        scope: "selected",
        revision,
        percent,
        product_ids: [id],
      }).success,
      true,
    );
  }
});
