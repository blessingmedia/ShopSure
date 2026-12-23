import { test } from "node:test";
import assert from "node:assert/strict";
import { productWithDetails } from "../src/pilot-catalogue.js";

test("Studio accepts independent shades of a size and bounds the entire listing", () => {
  const variants = Array.from({ length: 129 }, (_, i) => ({
    size: "XL",
    colour: "Shade " + i,
    stock: i,
  }));
  const draft = { name: "Tee", base_minor: 2550 };
  for (const count of [5, 20, 33, 128]) {
    const rows = variants.slice(0, count);
    assert.deepEqual(
      productWithDetails.parse({ ...draft, variants: rows }).variants,
      rows,
    );
  }
  assert.equal(
    productWithDetails.safeParse({ ...draft, variants }).success,
    false,
  );
  const duplicate = [
    ...variants.slice(0, 40),
    { ...variants[0], colour: "shade 0" },
  ];
  assert.equal(
    productWithDetails.safeParse({ ...draft, variants: duplicate }).success,
    false,
  );
});
