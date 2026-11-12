import test from "node:test";
import assert from "node:assert/strict";
import { products } from "../src/data/catalog.js";
import {
  validateListing,
  canEnterStudio,
  transitionFulfillment,
  calculateInsights,
  filterListings,
  validateCollection,
} from "../src/studio/domain.js";

const retailer = {
  id: "retailer-demo",
  role: "retailer",
  sellerId: "boutique",
};
const product = { ...products[0], status: "Draft" };
test("Studio requires approved assigned retailer and enforces listing ownership", () => {
  assert.equal(
    canEnterStudio(retailer, [{ id: "boutique", status: "Approved" }]),
    true,
  );
  assert.equal(
    canEnterStudio({ ...retailer, role: "customer" }, [
      { id: "boutique", status: "Approved" },
    ]),
    false,
  );
  assert.equal(
    canEnterStudio(retailer, [{ id: "boutique", status: "Pending" }]),
    false,
  );
  assert.throws(
    () =>
      validateListing({ ...product, sellerId: "urban" }, retailer, "Published"),
    /own/,
  );
});
test("listing validation rejects invalid prices, images, SKUs and inventory", () => {
  assert.equal(
    validateListing(product, retailer, "Submitted for Review").name,
    product.name,
  );
  for (const patch of [
    { name: "" },
    { priceCents: NaN },
    { originalCents: 100 },
    { image: "" },
    { category: "Electronics" },
    { variants: [{ ...product.variants[0], stock: -1 }] },
    { variants: [product.variants[0], product.variants[0]] },
  ])
    assert.throws(() =>
      validateListing(
        { ...product, ...patch },
        retailer,
        "Submitted for Review",
      ),
    );
});
test("retailer fulfillment is ordered and never certifies physical receipt", () => {
  let order = {
    id: "SS-1",
    status: "Placed",
    lines: [{ sellerId: "boutique" }],
    fulfillment: {},
  };
  for (const target of ["Available", "Ready for ShopSure collection"])
    order = transitionFulfillment(order, retailer, target, 100);
  assert.equal(order.fulfillment.boutique.status, "Ready for ShopSure collection");
  assert.notEqual(order.status, "Handed Over");
  assert.throws(
    () => transitionFulfillment(order, retailer, "Handed over"),
    /logistics|transition/,
  );
  assert.throws(
    () =>
      transitionFulfillment(
        order,
        { ...retailer, sellerId: "other" },
        "Packing",
      ),
    /assigned/,
  );
});
test("insights use completed seller lines and exclusive current/previous ranges", () => {
  const now = Date.UTC(2026, 9, 21, 10),
    day = 86400000;
  const orders = [
    {
      id: "one",
      status: "Delivered",
      createdAt: now - day,
      customerId: "a",
      lines: [
        {
          id: "tailored-blazer",
          sellerId: "boutique",
          qty: 2,
          priceCents: 4500,
        },
        { sellerId: "urban", qty: 1, priceCents: 2000 },
      ],
    },
    {
      id: "old",
      status: "Collected",
      createdAt: now - 12 * day,
      customerId: "a",
      lines: [
        {
          id: "tailored-blazer",
          sellerId: "boutique",
          qty: 1,
          priceCents: 4500,
        },
      ],
    },
    {
      id: "new",
      status: "Placed",
      createdAt: now,
      lines: [{ sellerId: "boutique", qty: 9, priceCents: 4500 }],
    },
  ];
  const week = calculateInsights(orders, "boutique", 7, now),
    month = calculateInsights(orders, "boutique", 30, now);
  assert.equal(week.revenueCents, 9000);
  assert.equal(week.units, 2);
  assert.equal(week.orders, 1);
  assert.equal(week.returningPercent, 100);
  assert.equal(month.revenueCents, 13500);
  assert.equal(
    week.points.reduce((sum, p) => sum + p.value, 0),
    week.revenueCents,
  );
});
test("listing filters and collections operate on owned products only", () => {
  const items = [
    product,
    {
      ...product,
      id: "second",
      status: "Published",
      variants: [{ ...product.variants[0], stock: 2 }],
    },
  ];
  assert.equal(filterListings(items, { status: "Drafts" }).length, 1);
  assert.equal(filterListings(items, { status: "Low stock" }).length, 1);
  assert.throws(
    () =>
      validateCollection(
        { name: "Test", productIds: ["missing"] },
        items,
        retailer,
      ),
    /own/,
  );
});
