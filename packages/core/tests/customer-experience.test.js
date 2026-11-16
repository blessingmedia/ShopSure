import test from "node:test";
import assert from "node:assert/strict";
import {
  nativeSeed,
  localSignup,
  localSignin,
  signOut,
  setBasket,
  basket,
  checkout,
  toggleWish,
  updateCustomerAccount,
  recordCustomerSupport,
} from "../demo/native.js";
import { addLine } from "../domain/commerce.js";
import { createRepository } from "../demo/repository.js";
import { filterCatalog } from "../domain/discovery.js";

const now = 1800000000000;
test("in-stock discovery excludes held variants", () => {
  const p = nativeSeed(now).catalog[0];
  const held = {
    ...p,
    variants: p.variants.map((v) => ({ ...v, stock: 5, stockHold: true })),
  };
  assert.deepEqual(filterCatalog([held], { inStock: true }), []);
});
let sequence = 0;
const context = {
  now,
  id: (prefix) => `${prefix}-customer-${++sequence}`,
  online: true,
};
function customer() {
  return localSignup(
    nativeSeed(now),
    {
      id: "local-customer",
      name: "QA Shopper",
      email: "qa@example.test",
      password: "demo-only",
    },
    { salt: "fixture", hash: "demo-verifier" },
  );
}
test("account editing cannot change another identity or staff assignment", () => {
  const s = customer(),
    next = updateCustomerAccount(s, {
      name: "Updated Shopper",
      contact: "updated@example.test",
    });
  assert.equal(next.session.id, s.session.id);
  assert.equal(next.session.name, "Updated Shopper");
  assert.equal(next.accounts[0].contact, "updated@example.test");
  assert.equal(next.accounts[0].credential.hash, "demo-verifier");
  assert.throws(
    () =>
      updateCustomerAccount(
        { ...s, session: { id: "staff", role: "admin" } },
        { name: "Changed", contact: "staff@example.test" },
      ),
    /customer/i,
  );
});
test("support records belong to the customer and cannot reference a foreign order", () => {
  const s = customer();
  assert.throws(
    () =>
      recordCustomerSupport(s, { message: "too short".slice(0, 5) }, context),
    /8 characters/,
  );
  assert.throws(
    () =>
      recordCustomerSupport(
        s,
        { message: "Please review my order", orderId: "foreign" },
        context,
      ),
    /own order/i,
  );
  const next = recordCustomerSupport(
    s,
    { topic: "Help", message: "Please review my sizing question" },
    context,
  );
  assert.equal(next.supportRequests[0].customerId, s.session.id);
  assert.equal(next.supportRequests[0].status, "Recorded locally");
  assert.equal(s.supportRequests, undefined);
});
test("sign-in sums exact guest SKUs once and preserves wishlist across sessions", () => {
  let s = customer();
  const p = s.catalog.find((p) => p.id === "tailored-blazer");
  s = setBasket(s, addLine([], p, { size: "M", color: "Emerald" }, 1));
  s = toggleWish(s, p.id);
  s = signOut(s);
  s = setBasket(s, addLine([], p, { size: "M", color: "Emerald" }, 1));
  s = localSignin(s, "qa@example.test", "demo-verifier");
  assert.equal(basket(s).length, 1);
  assert.equal(basket(s)[0].qty, 2);
  assert.deepEqual(s.baskets.guest, []);
  s = localSignin(signOut(s), "qa@example.test", "demo-verifier");
  assert.equal(basket(s)[0].qty, 2);
  assert.deepEqual(s.wishlists[s.session.id], [p.id]);
});
test("concurrent persisted checkout creates one order with the configured total", async () => {
  let s = customer();
  const p = s.catalog.find((p) => p.id === "tailored-blazer");
  s = setBasket(s, addLine([], p, { size: "M", color: "Emerald" }));
  let raw = JSON.stringify(s);
  const repo = createRepository(
    {
      getItem: async () => raw,
      setItem: async (_, value) => {
        raw = value;
      },
    },
    () => s,
  );
  await repo.load();
  const results = await Promise.allSettled([
    repo.commit((s) => checkout(s, "Gweru", "pickup", {}, context)),
    repo.commit((s) => checkout(s, "Gweru", "pickup", {}, context)),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const orders = repo
    .snapshot()
    .orders.filter((o) => o.customerId === s.session.id);
  assert.equal(orders.length, 1);
  assert.equal(orders[0].totalCents, 5300);
  assert.equal(orders[0].payment, "DEMO_NO_PAYMENT");
  assert.equal(
    repo
      .snapshot()
      .notifications.filter(
        (n) => n.orderId === orders[0].id && n.customerId === s.session.id,
      ).length,
    1,
  );
  assert.deepEqual(basket(repo.snapshot()), []);
});
