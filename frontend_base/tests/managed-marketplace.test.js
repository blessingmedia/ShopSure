import test from "node:test";
import assert from "node:assert/strict";
import {
  reserveInventory,
  finishReservation,
  updateInventoryProduct,
} from "../src/domain/inventory.js";
import {
  transitionFulfillment,
  confirmCourierReceipt,
  fulfillmentStatus,
} from "../src/studio/domain.js";
const seller = { role: "retailer", sellerId: "shop" };
const order = {
  id: "SS-test",
  status: "Placed",
  delivererId: "courier-1",
  lines: [{ sku: "one", qty: 1, sellerId: "shop" }],
  events: [],
};
test("reservation is idempotent, releases once and cannot oversell", () => {
  const state = {
    catalog: [{ status: "Published", variants: [{ sku: "one", stock: 1 }] }],
  };
  const held = reserveInventory(state, order);
  assert.equal(held.catalog[0].variants[0].stock, 0);
  assert.equal(held.catalog[0].variants[0].onHand, 1);
  assert.equal(reserveInventory(held, order), held);
  assert.throws(
    () => reserveInventory(held, { ...order, id: "other" }),
    /stock/,
  );
  const released = finishReservation(held, order.id, "released");
  assert.equal(released.catalog[0].variants[0].stock, 1);
  assert.equal(finishReservation(released, order.id, "released"), released);
  const collected = finishReservation(held, order.id, "collected");
  assert.equal(collected.catalog[0].variants[0].onHand, 0);
  assert.equal(collected.catalog[0].variants[0].reserved, 0);
});
test("stock editing preserves reserved goods and validates quantities", () => {
  const old = { variants: [{ sku: "one", onHand: 4, reserved: 2, stock: 2 }] };
  assert.equal(
    updateInventoryProduct(old, { variants: [{ sku: "one", stock: 5 }] })
      .variants[0].onHand,
    7,
  );
  assert.throws(
    () => updateInventoryProduct(old, { variants: [] }),
    /reserved/,
  );
  for (const stock of [-1, 1.5, NaN])
    assert.throws(
      () => updateInventoryProduct(old, { variants: [{ sku: "one", stock }] }),
      /whole/,
    );
});
test("retailer availability does not change shipment custody; only assigned courier collects", () => {
  let next = transitionFulfillment(order, seller, "Available", 100);
  assert.equal(next.shipment?.status, undefined);
  assert.equal(next.status, "Confirmed");
  next = transitionFulfillment(
    next,
    seller,
    "Ready for ShopSure collection",
    200,
  );
  assert.equal(
    fulfillmentStatus(next, "shop"),
    "Ready for ShopSure collection",
  );
  assert.throws(
    () => transitionFulfillment(next, seller, "Collected by ShopSure"),
    /transition|logistics/,
  );
  assert.throws(
    () =>
      confirmCourierReceipt(next, { role: "deliverer", delivererId: "other" }),
    /Assigned/,
  );
  next = confirmCourierReceipt(
    next,
    { role: "deliverer", delivererId: "courier-1" },
    300,
  );
  assert.equal(next.shipment.status, "Collected by ShopSure");
  assert.notEqual(next.status, "In Transit");
});

import {
  validateApplication,
  reviewApplication,
} from "../src/domain/retailerApplication.js";
test("application uses document DOB, removes identity data and never approves on a timer", () => {
  const input = {
    name: "Demo Store",
    origin: "Harare",
    documentType: "Passport",
    documentSelected: true,
    selfieChecked: true,
    dob: "2008-10-22",
    selfie: "never-save",
    document: "never-save",
  };
  const safe = validateApplication(input, new Date("2026-10-22T10:00:00Z"));
  assert.equal(safe.status, "Pending");
  for (const key of ["dob", "selfie", "document", "documentSelected"])
    assert.equal(Object.hasOwn(safe, key), false);
  assert.throws(
    () =>
      validateApplication(
        { ...input, dob: "2008-10-23" },
        new Date("2026-10-22T10:00:00Z"),
      ),
    /18/,
  );
  assert.throws(
    () => validateApplication({ ...input, dob: "2000-02-31" }),
    /valid/,
  );
  assert.throws(
    () => reviewApplication({ role: "customer" }, safe, "Approved"),
    /administrator/,
  );
  assert.equal(
    reviewApplication({ id: "admin-demo", role: "admin" }, safe, "Approved")
      .status,
    "Approved",
  );
  assert.equal(
    reviewApplication({ role: "admin" }, safe, "Changes requested").status,
    "Changes requested",
  );
});
test("multi-retailer confirmation waits for all sellers and pickup requires readiness", () => {
  const multi = {
    ...order,
    lines: [...order.lines, { sku: "two", qty: 1, sellerId: "other" }],
  };
  let next = transitionFulfillment(multi, seller, "Available");
  assert.equal(next.status, "Placed");
  next = transitionFulfillment(
    next,
    { role: "retailer", sellerId: "other" },
    "Available",
  );
  assert.equal(next.status, "Confirmed");
  next = transitionFulfillment(next, seller, "Ready for ShopSure collection");
  assert.throws(
    () =>
      confirmCourierReceipt(next, {
        role: "deliverer",
        delivererId: "courier-1",
      }),
    /All retailer/,
  );
  const cancelled = transitionFulfillment(multi, seller, "Unavailable");
  assert.equal(cancelled.status, "Cancelled");
  assert.equal(cancelled.fulfillment.shop.unavailableSku, "one");
  assert.match(cancelled.exception, /ShopSure handles customer/);
});

import { migrateInventorySnapshot } from "../src/domain/inventory.js";
test("legacy available quantities and pending reservations survive migration and cancellation", () => {
  const old = { catalog: [{ variants: [{ sku: "one", stock: 5 }] }] };
  const migrated = migrateInventorySnapshot(old, { one: 2 }, [order]);
  const v = migrated.catalog[0].variants[0];
  assert.equal(v.available, 2);
  assert.equal(v.reserved, 1);
  assert.equal(v.onHand, 3);
  assert.equal(
    migrateInventorySnapshot(migrated, { one: 99 }, [order]),
    migrated,
  );
  const released = finishReservation(migrated, order.id, "released");
  assert.equal(released.catalog[0].variants[0].available, 3);
});

import { approvedApplicationFor } from "../src/domain/retailerApplication.js";
test("anonymous reload never inherits a seed retailer application", () => {
  const retailers = [
    { id: "boutique", status: "Approved" },
    { id: "app", customerId: "customer-demo", status: "Pending" },
  ];
  assert.equal(approvedApplicationFor(null, retailers), undefined);
  assert.equal(
    approvedApplicationFor({ id: "customer-demo" }, retailers),
    undefined,
  );
  assert.equal(
    approvedApplicationFor({ id: "customer-demo" }, [
      ...retailers,
      { id: "approved", customerId: "customer-demo", status: "Approved" },
    ]).id,
    "approved",
  );
});

import { redeemToken } from "../src/domain/commerce.js";
import { transitionShipment } from "../src/studio/domain.js";
test("authorized final handover updates both order and shipment custody", () => {
  const ready = {
    ...order,
    status: "Ready for Pickup",
    centreId: "harare",
    shipment: { status: "Ready for Pickup", events: [] },
    token: { value: "DEMO-CODE", expires: 200, used: false },
  };
  const completed = redeemToken([ready], "DEMO-CODE", "harare", 100).order;
  assert.equal(completed.status, "Collected");
  assert.equal(completed.shipment.status, "Collected");
  assert.equal(completed.shipment.custodian, "customer");
  const home = {
    ...order,
    method: "home",
    status: "Out for Delivery",
    shipment: { status: "Out for Delivery", events: [] },
  };
  assert.equal(
    transitionShipment(
      home,
      { role: "deliverer", delivererId: "courier-1" },
      "Delivered",
      100,
    ).shipment.custodian,
    "customer",
  );
});

test("an unavailable SKU is removed from sale while other held units remain reserved", () => {
  const state = {
    catalog: [{ status: "Published", variants: [{ sku: "one", stock: 3 }] }],
  };
  const held = reserveInventory(reserveInventory(state, order), {
    ...order,
    id: "other",
  });
  const cancelled = finishReservation(held, order.id, "released", "one");
  assert.equal(cancelled.catalog[0].variants[0].available, 0);
  assert.equal(cancelled.catalog[0].variants[0].reserved, 1);
  assert.equal(cancelled.catalog[0].variants[0].onHand, 1);
  assert.equal(
    finishReservation(cancelled, order.id, "released", "one"),
    cancelled,
  );
});
test("cancelling before physical collection also closes the scheduled shipment", () => {
  const scheduled = {
    ...order,
    status: "Confirmed",
    method: "pickup",
    shipment: { status: "Collection scheduled", events: [] },
  };
  const cancelled = transitionOrder(scheduled, "Cancelled");
  assert.equal(cancelled.shipment.status, "Cancelled");
  assert.equal(cancelled.shipment.events.at(-1).status, "Cancelled");
});
import { transitionOrder } from "../src/domain/orderState.js";

test("retailer cannot report another seller SKU as unavailable", () => {
  assert.throws(
    () =>
      transitionFulfillment(order, seller, "Unavailable", 100, "foreign-sku"),
    /assigned item/,
  );
});
