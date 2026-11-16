import test from "node:test";
import assert from "node:assert/strict";
import { createStudioSeed } from "../src/studio/seed.js";
import {
  createSmartOrder,
  retailerConfirm,
  retailerReady,
  assignPickup,
  verifyHandoff,
  acknowledgeHandoff,
  pickupCredential,
  cancelSmartOrder,
  advanceGroupShipment,
  customerTracking,
  initializeSmartHandoff,
  reportStockDiscrepancy,
} from "../src/domain/smartHandoff.js";
let seq = 0;
const clock = { now: 1000, id: (p) => `${p}-${++seq}` };
const retailer = {
  id: "retailer-demo",
  role: "retailer",
  sellerId: "boutique",
};
const admin = { id: "fixture-admin", role: "admin", demo: true };
const courier = { id: "collector-demo-1", role: "collector" };
const seed = () =>
  initializeSmartHandoff({ ...createStudioSeed(1000), orders: [] });
function purchase(state, id = "SS-ONE", qty = 1, extra = []) {
  return createSmartOrder(
    state,
    {
      id,
      customerId: "customer-demo",
      status: "Placed",
      method: "pickup",
      createdAt: 1000,
      events: [{ status: "Placed", at: 1000 }],
      lines: [
        {
          id: "tailored-blazer",
          sku: "tailored-blazer-0-1",
          sellerId: "boutique",
          origin: "Harare",
          name: "Emerald Tailored Blazer",
          color: "Emerald",
          size: "M",
          qty,
          priceCents: 4500,
        },
        ...extra,
      ],
    },
    clock,
  );
}
function ready(state, id = "SS-ONE") {
  return retailerReady(
    retailerConfirm(state, retailer, id, clock),
    retailer,
    id,
    clock,
  );
}
const variant = (s) =>
  s.catalog
    .find((p) => p.id === "tailored-blazer")
    .variants.find((v) => v.sku === "tailored-blazer-0-1");
function accept(s, batch, qty) {
  const credential = pickupCredential(s, batch.batchId, retailer, 1000);
  return verifyHandoff(
    s,
    courier,
    credential,
    batch.collectionItems.map((i) => ({
      itemId: i.itemId,
      acceptedQuantity: qty ?? i.expectedQuantity,
      condition: "Good",
      exceptionReason:
        (qty ?? i.expectedQuantity) < i.expectedQuantity ? "Missing units" : "",
    })),
    clock,
  );
}
test("order identities, reservations, compatible batches and repeated retailer actions are stable", () => {
  let s = purchase(seed());
  const before = variant(seed()).stock;
  assert.equal(variant(s).available, before - 1);
  assert.ok(s.orders[0].lines[0].orderLineId);
  assert.ok(s.orders[0].reservationId);
  assert.equal(createSmartOrder(s, s.orders[0], clock), s);
  s = ready(s);
  assert.equal(s.pickupBatches.length, 1);
  const events = s.orders[0].events.length;
  const batch = s.pickupBatches[0];
  assert.equal(retailerReady(s, retailer, "SS-ONE", clock), s);
  assert.equal(retailerConfirm(s, retailer, "SS-ONE", clock), s);
  assert.equal(s.orders[0].events.length, events);
  s = ready(purchase(s, "SS-TWO"), "SS-TWO");
  assert.equal(s.pickupBatches.length, 1);
  assert.equal(s.pickupBatches[0].collectionItems.length, 2);
  assert.equal(s.pickupBatches[0].batchId, batch.batchId);
  const restored = initializeSmartHandoff(JSON.parse(JSON.stringify(s)));
  assert.equal(restored.pickupBatches[0].batchId, batch.batchId);
  assert.equal(
    restored.orders[0].lines[0].orderLineId,
    s.orders[0].lines[0].orderLineId,
  );
});
test("only both parties transfer custody; duplicate acknowledgments consume stock once", () => {
  let s = ready(purchase(seed()));
  const batch = s.pickupBatches[0],
    base = variant(s).onHand;
  assert.throws(
    () => pickupCredential(s, batch.batchId, retailer, 1000),
    /assigned/,
  );
  s = assignPickup(
    s,
    admin,
    batch.batchId,
    courier.id,
    { start: 900, end: 2000 },
    clock,
  );
  s = accept(s, s.pickupBatches[0]);
  assert.equal(s.pickupBatches[0].handoffState, "COURIER_VERIFIED");
  assert.equal(variant(s).onHand, base);
  assert.equal(s.custodyReceipts.length, 0);
  s = acknowledgeHandoff(s, retailer, batch.batchId, clock);
  assert.equal(s.pickupBatches[0].handoffState, "COLLECTED");
  assert.equal(s.custodyReceipts.length, 1);
  assert.equal(variant(s).onHand, base - 1);
  assert.equal(variant(s).reserved, 0);
  assert.equal(s.orders[0].status, "Collected by ShopSure");
  assert.equal(s.shipments[0].status, "AWAITING_PROCESSING");
  assert.equal(s.parcels.length, 0);
  assert.equal(acknowledgeHandoff(s, retailer, batch.batchId, clock), s);
});
test("wrong owner, collector, batch, expired credential and altered manifests fail", () => {
  let s = ready(purchase(seed()));
  const batch = s.pickupBatches[0];
  s = assignPickup(
    s,
    admin,
    batch.batchId,
    courier.id,
    { start: 900, end: 2000 },
    clock,
  );
  const code = pickupCredential(s, batch.batchId, retailer, 1000);
  const manifest = s.pickupBatches[0].collectionItems.map((i) => ({
    itemId: i.itemId,
    acceptedQuantity: 1,
    condition: "Good",
  }));
  assert.throws(
    () => verifyHandoff(s, { ...courier, id: "other" }, code, manifest, clock),
    /assigned/,
  );
  assert.throws(
    () =>
      verifyHandoff(
        s,
        courier,
        JSON.stringify({ ...JSON.parse(code), batchId: "wrong" }),
        manifest,
        clock,
      ),
    /batch/,
  );
  assert.throws(
    () => verifyHandoff(s, courier, code, manifest, { ...clock, now: 2001 }),
    /expired|window/,
  );
  assert.throws(
    () =>
      verifyHandoff(
        s,
        courier,
        code,
        [{ ...manifest[0], acceptedQuantity: 999 }],
        clock,
      ),
    /quantit/,
  );
  assert.throws(
    () =>
      verifyHandoff(
        s,
        courier,
        code,
        [{ ...manifest[0], itemId: "foreign" }],
        clock,
      ),
    /manifest/,
  );
  assert.throws(
    () =>
      acknowledgeHandoff(
        s,
        { ...retailer, sellerId: "other" },
        batch.batchId,
        clock,
      ),
    /own/,
  );
});
test("partial acceptance keeps missing units reserved and creates one exact receipt", () => {
  let s = ready(purchase(seed(), "SS-ONE", 3));
  const batch = s.pickupBatches[0],
    base = variant(s).onHand;
  s = assignPickup(
    s,
    admin,
    batch.batchId,
    courier.id,
    { start: 900, end: 2000 },
    clock,
  );
  s = accept(s, s.pickupBatches[0], 1);
  s = acknowledgeHandoff(s, retailer, batch.batchId, clock);
  assert.equal(variant(s).onHand, base - 1);
  assert.equal(variant(s).reserved, 2);
  assert.equal(s.pickupBatches[0].status, "PARTIALLY_COLLECTED");
  assert.equal(s.custodyReceipts[0].acceptedItems[0].acceptedQuantity, 1);
  assert.equal(s.custodyReceipts[0].exceptions[0].outstandingQuantity, 2);
  assert.notEqual(s.orders[0].status, "Collected by ShopSure");
  assert.equal(s.exceptions.length, 1);
});
test("cancellation releases reservations and removes cancelled lines from an unverified batch", () => {
  let s = ready(purchase(seed()));
  const available = variant(seed()).stock;
  s = cancelSmartOrder(
    s,
    { id: "customer-demo", role: "customer" },
    "SS-ONE",
    clock,
  );
  assert.equal(variant(s).available, available);
  assert.equal(s.pickupBatches[0].status, "CANCELLED");
  assert.equal(customerTracking(s, s.orders[0]).groups[0].status, "Cancelled");
  assert.equal(
    cancelSmartOrder(
      s,
      { id: "customer-demo", role: "customer" },
      "SS-ONE",
      clock,
    ),
    s,
  );
});
test("multi-retailer shipments cannot prematurely complete a consolidated order", () => {
  let s = seed();
  const other = s.catalog.find((p) => p.sellerId !== "boutique");
  const v = other.variants.find((v) => v.stock > 0);
  s = purchase(s, "SS-SPLIT", 1, [
    {
      id: other.id,
      sku: v.sku,
      sellerId: other.sellerId,
      origin: other.origin,
      name: other.name,
      color: v.color,
      size: v.size,
      qty: 1,
      priceCents: other.priceCents,
    },
  ]);
  s = ready(s, "SS-SPLIT");
  assert.equal(s.pickupBatches.length, 1);
  assert.ok(
    s.pickupBatches[0].collectionItems.every(
      (i) => i.retailerId === "boutique",
    ),
  );
  const b = s.pickupBatches[0];
  s = assignPickup(
    s,
    admin,
    b.batchId,
    courier.id,
    { start: 900, end: 2000 },
    clock,
  );
  s = accept(s, s.pickupBatches[0]);
  s = acknowledgeHandoff(s, retailer, b.batchId, clock);
  assert.notEqual(s.orders[0].status, "Collected by ShopSure");
  const shipment = s.shipments.find((x) => x.retailerId === "boutique");
  for (const target of [
    "PROCESSING",
    "PACKAGED",
    "DISPATCHED",
    "IN_TRANSIT",
    "READY_FOR_PICKUP",
    "COLLECTED",
  ])
    s = advanceGroupShipment(s, admin, shipment.shipmentId, target, clock);
  assert.notEqual(s.orders[0].status, "Collected");
  assert.equal(customerTracking(s, s.orders[0]).groups.length, 2);
  assert.equal(s.parcels.length, 1);
});
test("an on-hand discrepancy keeps reserved balances intact and blocks selling pending review", () => {
  let s = purchase(seed());
  const before = variant(s);
  s = reportStockDiscrepancy(
    s,
    retailer,
    "tailored-blazer",
    before.sku,
    0,
    "Count discrepancy",
    clock,
  );
  assert.equal(variant(s).onHand, before.onHand);
  assert.equal(variant(s).reserved, 1);
  assert.equal(variant(s).stockHold, true);
  assert.throws(() => purchase(s, "SS-NEXT"), /hold|stock/);
});
import { updateInventoryProduct } from "../src/domain/inventory.js";
import { reportAvailabilityIssue } from "../src/domain/smartHandoff.js";
test("explicit on-hand changes never go below reservations and leave available formula intact", () => {
  const existing = {
    variants: [{ sku: "one", stock: 2, reserved: 3, onHand: 5 }],
  };
  const changed = updateInventoryProduct(existing, {
    lowStockThreshold: 2,
    variants: [{ sku: "one", stockInputMode: "onHand", onHand: 4, stock: 1 }],
  });
  assert.equal(changed.variants[0].available, 1);
  assert.equal(changed.variants[0].reserved, 3);
  assert.equal(changed.variants[0].lowStockThreshold, 2);
  assert.throws(
    () =>
      updateInventoryProduct(existing, {
        variants: [
          { sku: "one", stockInputMode: "onHand", onHand: 2, stock: 0 },
        ],
      }),
    /reserved/,
  );
});
test("an availability issue preserves existing reservations and never pretends custody or cancellation", () => {
  let s = purchase(seed());
  s = reportAvailabilityIssue(
    s,
    retailer,
    "SS-ONE",
    "tailored-blazer-0-1",
    "Item count mismatch",
    clock,
  );
  assert.equal(variant(s).reserved, 1);
  assert.equal(s.orders[0].status, "ShopSure reviewing an item issue");
  assert.equal(s.custodyReceipts.length, 0);
  assert.equal(s.pickupBatches.length, 0);
  assert.equal(
    reportAvailabilityIssue(
      s,
      retailer,
      "SS-ONE",
      "tailored-blazer-0-1",
      "Item count mismatch",
      clock,
    ),
    s,
  );
  assert.throws(() => retailerReady(s, retailer, "SS-ONE", clock), /Confirm/);
});
test("cancelled manifests invalidate an already-issued QR and keep other orders collectible", () => {
  let s = ready(purchase(seed()));
  s = ready(purchase(s, "SS-TWO"), "SS-TWO");
  const id = s.pickupBatches[0].batchId;
  s = assignPickup(s, admin, id, courier.id, { start: 900, end: 2000 }, clock);
  const code = pickupCredential(s, id, retailer, 1000);
  s = cancelSmartOrder(
    s,
    { id: "customer-demo", role: "customer" },
    "SS-ONE",
    clock,
  );
  assert.equal(s.pickupBatches[0].collectionItems.length, 1);
  assert.equal(s.pickupBatches[0].assignedCourierId, null);
  assert.throws(() => verifyHandoff(s, courier, code, [], clock), /assigned/);
});
test("duplicate QR acceptance is rejected before and after the retailer acknowledgment", () => {
  let s = ready(purchase(seed()));
  const id = s.pickupBatches[0].batchId;
  s = assignPickup(s, admin, id, courier.id, { start: 900, end: 2000 }, clock);
  const code = pickupCredential(s, id, retailer, 1000),
    items = s.pickupBatches[0].collectionItems.map((i) => ({
      itemId: i.itemId,
      acceptedQuantity: 1,
      condition: "Good",
    }));
  s = verifyHandoff(s, courier, code, items, clock);
  assert.throws(() => verifyHandoff(s, courier, code, items, clock), /used/);
  s = acknowledgeHandoff(s, retailer, id, clock);
  assert.throws(() => verifyHandoff(s, courier, code, items, clock), /used/);
  assert.equal(s.custodyReceipts.length, 1);
});
test("damaged and missing items require explicit exceptions and zero accepted units never consume stock", () => {
  let s = ready(purchase(seed()));
  const id = s.pickupBatches[0].batchId;
  s = assignPickup(s, admin, id, courier.id, { start: 900, end: 2000 }, clock);
  const code = pickupCredential(s, id, retailer, 1000),
    i = s.pickupBatches[0].collectionItems[0];
  assert.throws(
    () =>
      verifyHandoff(
        s,
        courier,
        code,
        [{ itemId: i.itemId, acceptedQuantity: 1, condition: "Damaged" }],
        clock,
      ),
    /Damaged/,
  );
  assert.throws(
    () =>
      verifyHandoff(
        s,
        courier,
        code,
        [{ itemId: i.itemId, acceptedQuantity: 0, condition: "Good" }],
        clock,
      ),
    /exception/,
  );
  const before = variant(s).onHand;
  s = verifyHandoff(
    s,
    courier,
    code,
    [
      {
        itemId: i.itemId,
        acceptedQuantity: 0,
        condition: "Damaged",
        exceptionReason: "Damaged garment rejected",
      },
    ],
    clock,
  );
  s = acknowledgeHandoff(s, retailer, id, clock);
  assert.equal(variant(s).onHand, before);
  assert.equal(variant(s).reserved, 1);
  assert.equal(s.custodyReceipts[0].acceptedItems.length, 0);
  assert.notEqual(s.orders[0].status, "Collected by ShopSure");
});

import {
  assignedPickupBatches,
  collectionManifest,
} from "../src/domain/smartHandoff.js";
test("future collector manifest and receipt access enforce retailer and assignment scopes", () => {
  let s = ready(purchase(seed()));
  const id = s.pickupBatches[0].batchId;
  s = assignPickup(s, admin, id, courier.id, { start: 900, end: 2000 }, clock);
  assert.equal(assignedPickupBatches(s, courier).length, 1);
  assert.equal(
    assignedPickupBatches(s, { role: "collector", id: "other" }).length,
    0,
  );
  assert.equal(collectionManifest(s, retailer, id).batchId, id);
  assert.throws(
    () => collectionManifest(s, { role: "retailer", sellerId: "other" }, id),
    /own/,
  );
  assert.throws(
    () => collectionManifest(s, { role: "collector", id: "other" }, id),
    /Assigned/,
  );
});
test("new order cannot inject completed groups or an arbitrary reservation identity", () => {
  const state = seed();
  const forged = {
    id: "SS-FORGED",
    customerId: "customer-demo",
    method: "pickup",
    reservationId: "someone-else",
    status: "Delivered",
    fulfillment: { boutique: { status: "Collected by ShopSure" } },
    fulfillmentGroups: [
      { groupId: "forged", retailerId: "other", collectionStatus: "COLLECTED" },
    ],
    createdAt: 1000,
    events: [{ status: "Delivered", at: 999 }],
    lines: [
      {
        id: "tailored-blazer",
        sku: "tailored-blazer-0-1",
        sellerId: "boutique",
        origin: "Harare",
        color: "Emerald",
        size: "M",
        qty: 1,
      },
    ],
  };
  const s = createSmartOrder(state, forged, clock);
  assert.equal(s.orders[0].status, "Placed");
  assert.equal(s.orders[0].reservationId, "RS-SS-FORGED");
  assert.deepEqual(s.orders[0].events, [{ status: "Placed", at: clock.now }]);
  assert.deepEqual(s.orders[0].fulfillment, {});
  assert.notEqual(s.orders[0].fulfillmentGroups[0].groupId, "forged");
  assert.equal(
    s.orders[0].fulfillmentGroups[0].collectionStatus,
    "PENDING_COLLECTION",
  );
});
