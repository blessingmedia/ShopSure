import test from "node:test";
import assert from "node:assert/strict";
import {
  quoteShipping,
  addLine,
  validateCart,
  redeemToken,
  registerCustomer,
  canAccess,
} from "../src/domain/commerce.js";
import { products } from "../src/data/catalog.js";
test("sized products cannot silently default a size", () =>
  assert.throws(() => addLine([], products[0], {}, 1), /size/i));
test("cart stores exact SKU and limits combined quantities to stock", () => {
  const p = products[0],
    v = p.variants.find((v) => v.stock > 0);
  const cart = addLine([], p, v, 1);
  assert.equal(cart[0].sku, v.sku);
  assert.throws(() => addLine(cart, p, v, v.stock), /stock/i);
});
test("unknown product cannot validate as a fallback blazer", () =>
  assert.ok(
    validateCart([{ id: "missing", sku: "fake", qty: 1 }], products).length,
  ));
test("separate origins receive separate integer-cent quotes", () => {
  const q = quoteShipping(
    [{ origin: "Harare" }, { origin: "Kadoma" }],
    "Gweru",
  );
  assert.equal(q.groups.length, 2);
  assert.equal(
    q.cents,
    q.groups.reduce((s, g) => s + g.cents, 0),
  );
  assert.equal(q.groups[0].cents, 800);
});
test("unsupported destinations fail closed", () =>
  assert.equal(
    quoteShipping([{ origin: "Harare" }], "Bulawayo").error,
    "No demo road-distance quotation available.",
  ));
test("customer registration ignores attempted role escalation", () =>
  assert.equal(
    registerCustomer({ name: "Test", role: "superadmin" }).role,
    "customer",
  ));
test("customer cannot access operations", () =>
  assert.equal(canAccess({ role: "customer" }, "admin"), false));
test("tokens reject unknown, expired, reused, mismatched and not ready", () => {
  const o = {
    id: "SS-1",
    status: "Ready for Pickup",
    centreId: "harare",
    token: { value: "DEMO-X", expires: 200, used: false },
  };
  assert.equal(
    redeemToken([o], "DEMO-X", "harare", 100).order.status,
    "Collected",
  );
  for (const [code, centre, now, order] of [
    ["unknown", "harare", 100, o],
    ["DEMO-X", "other", 100, o],
    ["DEMO-X", "harare", 201, o],
    ["DEMO-X", "harare", 100, { ...o, token: { ...o.token, used: true } }],
    ["DEMO-X", "harare", 100, { ...o, status: "Placed" }],
  ])
    assert.ok(redeemToken([order], code, centre, now).error);
});
