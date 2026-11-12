import * as Collect from '../src/domain/collect.js';
import test from "node:test";
import assert from "node:assert/strict";
import { createStudioSeed, createStudioOrders } from "../src/studio/seed.js";
import {
  initializeSmartHandoff,
  acknowledgeHandoff,
  createSmartOrder,
  retailerConfirm,
} from "../src/domain/smartHandoff.js";
import * as C from "../src/domain/courier.js";
import {
  recordProviderEvent,
  providerAssignment,
} from "../src/domain/logisticsProvider.js";
const user = C.courierProfiles[0],
  partner = C.courierProfiles[1],
  clock = { now: 1000 };
function fixture(p = user) {
  return C.prepareCourierDemo(
    initializeSmartHandoff({ ...createStudioSeed(1000), orders: [] }),
    p,
    clock,
  );
}
function checked(s, p = user, partial = false) {
  const a = C.assignmentsFor(s, p)[0],
    id = a.assignmentId;
  s = C.arrival(s, p, id);
  s = C.validateCode(s, p, id, a.batch.credential.value, clock);
  return C.inspectGoods(
    s,
    p,
    id,
    a.batch.collectionItems.map((i) => ({
      itemId: i.itemId,
      acceptedQuantity: partial ? 1 : i.expectedQuantity,
      condition: "Good",
      exceptionReason: partial ? "Missing unit" : "",
    })),
    clock,
  );
}
test("scan, inspection and two-party receipt preserve inventory until acknowledgment; retry is idempotent", () => {
  let s = fixture(),
    a = C.assignmentsFor(s, user)[0],
    id = a.assignmentId;
  assert.throws(() => C.acceptGoods(s, user, id, clock), /Check physical/);
  s = checked(s);
  assert.equal(s.custodyReceipts.length, 0);
  s = C.acceptGoods(s, user, id, clock);
  assert.equal(s.custodyReceipts.length, 0);
  assert.equal(C.acceptGoods(s, user, id, clock), s);
  s = acknowledgeHandoff(
    s,
    { id: "retailer-demo", role: "retailer", sellerId: "boutique" },
    id,
    clock,
  );
  assert.equal(s.custodyReceipts.length, 1);
  assert.equal(s.orders[0].status, "Collected by ShopSure");
  assert.equal(
    acknowledgeHandoff(
      s,
      { id: "retailer-demo", role: "retailer", sellerId: "boutique" },
      id,
      clock,
    ),
    s,
  );
  s = C.createHubTask(s, user, id);
  const t = C.assignmentsFor(s, user).find(
    (a) => a.assignmentType === "HUB_DROPOFF",
  );
  assert.throws(
    () => C.movementAction(s, user, t.assignmentId, "ACKNOWLEDGE_DEMO", clock),
    /preceding/,
  );
  s = C.movementAction(s, user, t.assignmentId, "ARRIVE", clock);
  s = C.movementAction(s, user, t.assignmentId, "ACKNOWLEDGE_DEMO", clock);
  assert.equal(s.custodyReceipts.length, 2);
  assert.equal(
    C.movementAction(s, user, t.assignmentId, "ACKNOWLEDGE_DEMO", clock),
    s,
  );
});
test("partial collection keeps missing units outstanding and records actual receipt", () => {
  let s = checked(fixture(), user, true),
    id = C.assignmentsFor(s, user)[0].assignmentId;
  s = C.acceptGoods(s, user, id, clock);
  s = acknowledgeHandoff(
    s,
    { id: "r", role: "retailer", sellerId: "boutique" },
    id,
    clock,
  );
  assert.equal(s.pickupBatches[0].status, "PARTIALLY_COLLECTED");
  assert.equal(s.custodyReceipts[0].acceptedItems[0].acceptedQuantity, 1);
  assert.equal(s.custodyReceipts[0].exceptions[0].exceptionQuantity, 1);
});
test("wrong batch, offline, expiry, suspension, role and organization scope reject without records", () => {
  let s = fixture(),
    a = C.assignmentsFor(s, user)[0],
    id = a.assignmentId;
  s = C.arrival(s, user, id);
  assert.throws(
    () =>
      C.validateCode(s, user, id, JSON.stringify({ batchId: "wrong" }), clock),
    /Wrong batch/,
  );
  assert.throws(
    () =>
      C.validateCode(s, user, id, a.batch.credential.value, {
        ...clock,
        online: false,
      }),
    /reconnect/,
  );
  assert.throws(
    () =>
      C.validateCode(s, user, id, a.batch.credential.value, { now: 999999999 }),
    /expired/,
  );
  assert.throws(() => C.authorize(s, partner, id), /not authorized/);
  assert.throws(
    () => C.profileFor({ id: user.id, role: "customer" }),
    /Invited/,
  );
  assert.equal(C.assignmentsFor(s, partner).length, 0);
  assert.equal(s.custodyReceipts.length, 0);
  s = {
    ...s,
    deliveryOrganizations: C.organizations.map((o) => ({
      ...o,
      operationalStatus: "SUSPENDED",
    })),
  };
  assert.throws(() => C.authorize(s, user, id), /suspended/);
});
test("fictional contracted courier completes own collection and active duty is protected", () => {
  let s = fixture(partner),
    id = C.assignmentsFor(s, partner)[0].assignmentId;
  assert.equal(C.assignmentsFor(s, user).length, 0);
  s = checked(s, partner);
  assert.throws(() => C.setDuty(s, partner, false), /Active goods/);
  s = C.acceptGoods(s, partner, id, clock);
  s = acknowledgeHandoff(
    s,
    { id: "r", role: "retailer", sellerId: "boutique" },
    id,
    clock,
  );
  assert.equal(s.custodyReceipts[0].collectorId, partner.id);
  const replay = C.prepareCourierDemo(s, partner, clock);
  assert.equal(replay.orders.length, s.orders.length + 1);
  assert.equal(replay.custodyReceipts.length, s.custodyReceipts.length);
  assert.equal(C.prepareCourierDemo(replay, partner, clock), replay);
});
test("retailer readiness creates a scoped courier task on every new order, once", () => {
  let s = fixture();
  s = createSmartOrder(
    s,
    {
      id: "SS-NEXT",
      customerId: "customer-demo",
      method: "pickup",
      lines: [
        {
          id: "tailored-blazer",
          sku: "tailored-blazer-0-1",
          sellerId: "boutique",
          color: "Emerald",
          size: "M",
          qty: 1,
        },
      ],
    },
    clock,
  );
  const r = { id: "retailer-demo", role: "retailer", sellerId: "boutique" };
  s = retailerConfirm(s, r, "SS-NEXT", clock);
  s = C.readyForCourierDemo(s, r, "SS-NEXT", clock);
  const a = C.assignmentsFor(s, user).find((a) => a.reference === "SS-NEXT");
  assert.ok(a);
  assert.equal(a.currentStatus, "ASSIGNED");
  assert.ok(a.batch.credential.manualCode);
  assert.equal(C.readyForCourierDemo(s, r, "SS-NEXT", clock), s);
  assert.throws(
    () =>
      C.readyForCourierDemo(s, { ...r, sellerId: "other" }, "SS-NEXT", clock),
    /own/,
  );
});
test("legacy Retailer seed readiness reserves actual goods and enters the same courier flow", () => {
  let s = initializeSmartHandoff({
      ...createStudioSeed(1000),
      orders: createStudioOrders(1000),
    }),
    r = { id: "retailer-demo", role: "retailer", sellerId: "boutique" };
  assert.throws(
    () => C.readyForCourierDemo(s, r, "SS-STUDIO-1028", clock),
    /availability/,
  );
  s = C.readyForCourierDemo(s, r, "SS-STUDIO-1030", clock);
  const order = s.orders.find((o) => o.id === "SS-STUDIO-1030");
  assert.equal(order.smartHandoff, true);
  assert.ok(s.reservations[order.id]);
  assert.ok(C.assignmentsFor(s, user).find((a) => a.reference === order.id));
  assert.equal(C.readyForCourierDemo(s, r, order.id, clock), s);
  assert.throws(
    () => C.readyForCourierDemo(s, r, "SS-STUDIO-1034", clock),
    /completed/,
  );
});
test("repeat retailer demos preserve receipts and create fresh available orders before readiness", () => {
  let s = fixture(),
    id = C.assignmentsFor(s, user)[0].assignmentId;
  s = checked(s);
  s = C.acceptGoods(s, user, id, clock);
  const r = { id: "retailer-demo", role: "retailer", sellerId: "boutique" };
  s = acknowledgeHandoff(s, r, id, clock);
  const oldReceipt = structuredClone(s.custodyReceipts[0]);
  for (let run = 0; run < 4; run++) {
    s = C.startRetailerCourierDemo(s, r, clock);
    let o = s.orders[0];
    assert.equal(o.fulfillment.boutique.status, "Available");
    assert.equal(C.startRetailerCourierDemo(s, r, clock), s);
    s = C.readyForCourierDemo(s, r, o.id, clock);
    const a = C.assignmentsFor(s, user).find((a) => a.reference === o.id);
    s = C.arrival(s, user, a.assignmentId);
    s = C.validateCode(
      s,
      user,
      a.assignmentId,
      a.batch.credential.manualCode,
      clock,
    );
    s = C.inspectGoods(
      s,
      user,
      a.assignmentId,
      a.batch.collectionItems.map((i) => ({
        itemId: i.itemId,
        acceptedQuantity: i.expectedQuantity,
        condition: "Good",
      })),
      clock,
    );
    s = C.acceptGoods(s, user, a.assignmentId, clock);
    s = acknowledgeHandoff(s, r, a.assignmentId, clock);
  }
  assert.equal(s.custodyReceipts.length, 5);
  assert.deepEqual(s.custodyReceipts[0], oldReceipt);
  assert.equal(new Set(s.pickupBatches.map((b) => b.batchId)).size, 5);
  assert.ok(s.handoffAudit.some((e) => e.type === "DEMO_STOCK_ADDED"));
});
test("expired demo pickups renew without resetting stock or completed receipts", () => {
  let s = fixture(),
    a = C.assignmentsFor(s, user)[0],
    id = a.assignmentId;
  s = C.arrival(s, user, id);
  s = C.validateCode(s, user, id, a.batch.credential.value, clock);
  const late = { now: a.batch.credential.expiresAt + 1 },
    r = { id: "retailer-demo", role: "retailer", sellerId: "boutique" },
    before = s.catalog;
  s = C.renewCourierDemoPickup(s, r, id, late);
  const renewed = C.assignmentsFor(s, user)[0];
  assert.equal(renewed.currentStatus, "ASSIGNED");
  assert.deepEqual(s.catalog, before);
  assert.notEqual(renewed.batch.credential.value, a.batch.credential.value);
  assert.equal(s.custodyReceipts.length, 0);
  assert.equal(C.renewCourierDemoPickup(s, r, id, late), s);
  s = C.arrival(s, user, id);
  assert.throws(
    () => C.validateCode(s, user, id, a.batch.credential.value, late),
    /Invalid/,
  );
  assert.doesNotThrow(() =>
    C.validateCode(s, user, id, renewed.batch.credential.manualCode, late),
  );
});
test("provider observations are scoped, deduplicated and cannot certify collection or delivery", () => {
  let s = fixture(partner),
    id = C.assignmentsFor(s, partner)[0].assignmentId;
  const e = {
    assignmentId: id,
    organizationId: partner.organizationId,
    providerEventId: "E1",
    providerReference: "REF1",
    status: "delivered",
    at: 1000,
  };
  s = recordProviderEvent(s, partner, e);
  assert.equal(s.custodyReceipts.length, 0);
  assert.equal(C.assignmentsFor(s, partner)[0].currentStatus, "ASSIGNED");
  assert.equal(recordProviderEvent(s, partner, e), s);
  assert.throws(() => recordProviderEvent(s, user, e), /not authorized/);
  assert.equal(
    providerAssignment(s, partner, id).organizationId,
    partner.organizationId,
  );
  assert.equal(providerAssignment(s, partner, id).customerId, undefined);
});
test("packaging and each receiving party precede pickup-centre tracking; short codes use shared validation", () => {
  let s = fixture(),
    a = C.assignmentsFor(s, user)[0],
    id = a.assignmentId;
  s = C.arrival(s, user, id);
  s = C.validateCode(s, user, id, a.batch.credential.manualCode, clock);
  s = C.inspectGoods(
    s,
    user,
    id,
    a.batch.collectionItems.map((i) => ({
      itemId: i.itemId,
      acceptedQuantity: i.expectedQuantity,
      condition: "Good",
    })),
    clock,
  );
  s = C.acceptGoods(s, user, id, clock);
  s = acknowledgeHandoff(
    s,
    { id: "r", role: "retailer", sellerId: "boutique" },
    id,
    clock,
  );
  s = C.createHubTask(s, user, id);
  let task = C.assignmentsFor(s, user).find(
    (a) => a.assignmentType === "HUB_DROPOFF",
  );
  for (const type of [
    "HUB_DROPOFF",
    "HUB_COLLECTION",
    "INTER_HUB_TRANSFER",
    "PICKUP_CENTRE_DELIVERY",
  ]) {
    assert.equal(task.assignmentType, type);
    if (task.parcelId)
      assert.throws(
        () => C.movementAction(s, user, task.assignmentId, "ARRIVE", clock),
        /seal/,
      );
    s = C.movementAction(s, user, task.assignmentId, "ARRIVE", {
      ...clock,
      sealVerified: true,
    });
    if (type === "PICKUP_CENTRE_DELIVERY") {
      assert.throws(() => C.movementAction(s, user, task.assignmentId, "ACKNOWLEDGE_DEMO", clock), /Centre staff/);
      const employee = { id: 'pickup-demo', role: 'pickup', centreId: 'gweru' };
      s = Collect.identifyIncoming(s, employee, task.parcelId, clock);
      s = Collect.receiveAndStore(s, employee, task.parcelId, { parcel: true, seal: true, undamaged: true, courier: true, count: 1, shelf: 'A-01', stored: true }, clock);
    } else s = C.movementAction(s, user, task.assignmentId, "ACKNOWLEDGE_DEMO", clock);
    if (type !== "PICKUP_CENTRE_DELIVERY") {
      s = C.prepareNextMovement(s, user, task.assignmentId, clock);
      task = C.assignmentsFor(s, user).find(
        (a) => a.currentStatus === "IN_TRANSIT",
      );
    }
  }
  assert.equal(s.parcels.length, 1);
  assert.equal(s.orders[0].status, "Ready for Pickup");
  assert.equal(s.custodyReceipts.length, 5);
});
test("withdrawal preserves held stock, rotates the code and permits a retailer-code retry", () => {
  let s = checked(fixture());
  const id = C.assignmentsFor(s, user)[0].assignmentId;
  s = C.acceptGoods(s, user, id, clock);
  const before = structuredClone(s),
    oldCode = s.pickupBatches[0].credential.manualCode;
  s = C.withdrawConfirmation(s, user, id, clock);
  assert.equal(s.pickupBatches[0].handoffState, "PENDING_COLLECTION");
  assert.equal(s.pickupBatches[0].verification, null);
  assert.notEqual(s.pickupBatches[0].credential.manualCode, oldCode);
  assert.deepEqual(s.catalog, before.catalog);
  assert.deepEqual(s.reservations, before.reservations);
  assert.equal(s.custodyReceipts.length, 0);
  assert.equal(C.withdrawConfirmation(s, user, id, clock), s);
  assert.throws(
    () => C.validateCode(s, user, id, oldCode, clock),
    /Invalid|match/,
  );
  s = C.validateCode(
    s,
    user,
    id,
    s.pickupBatches[0].credential.manualCode,
    clock,
  );
  s = C.inspectGoods(
    s,
    user,
    id,
    before.pickupBatches[0].inspectedItems,
    clock,
  );
  s = C.acceptGoods(s, user, id, clock);
  s = acknowledgeHandoff(
    s,
    { id: "retailer-demo", role: "retailer", sellerId: "boutique" },
    id,
    clock,
  );
  assert.equal(s.custodyReceipts.length, 1);
  assert.throws(
    () => C.withdrawConfirmation(s, user, id, clock),
    /completed|final|retailer/i,
  );
});
test("withdrawal rejects another courier and cannot undo a retailer-confirmed handoff", () => {
  let s = checked(fixture());
  const id = C.assignmentsFor(s, user)[0].assignmentId;
  s = C.acceptGoods(s, user, id, clock);
  assert.throws(
    () => C.withdrawConfirmation(s, partner, id, clock),
    /authorized/,
  );
  assert.throws(
    () => C.withdrawConfirmation(s, user, id, { ...clock, online: false }),
    /reconnect/,
  );
  const completed = acknowledgeHandoff(
    s,
    { id: "retailer-demo", role: "retailer", sellerId: "boutique" },
    id,
    clock,
  );
  assert.throws(
    () => C.withdrawConfirmation(completed, user, id, clock),
    /completed|final|retailer/i,
  );
  assert.equal(completed.custodyReceipts.length, 1);
});
