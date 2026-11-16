import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../src/domain/collect.js";
import {
  initializeSmartHandoff,
  customerTracking,
} from "../src/domain/smartHandoff.js";
const user = { id: "collect-kadoma-demo", role: "pickup", centreId: "kadoma" };
const context = { now: Date.UTC(2026, 10, 12, 8), online: true };
const seed = () =>
  C.prepareCollectDemo(initializeSmartHandoff({ orders: [] }), user, context);
const checks = {
  parcel: true,
  condition: true,
  recipient: true,
  holderAnswer: "684219",
};
test("upstream order identifiers are preserved when loading Collect fixtures", () => {
  const upstream = {
    id: "SS-1028",
    customerId: "other",
    lines: [],
    fulfillmentGroups: [],
  };
  const state = initializeSmartHandoff({ orders: [upstream] });
  const s = C.prepareCollectDemo(state, user, context);
  assert.equal(s.orders.filter((o) => o.id === upstream.id).length, 1);
  assert.equal(
    s.orders.find((o) => o.id === upstream.id).collectFixture,
    undefined,
  );
  assert.equal(
    s.parcels.some((p) => p.parcelId === "PKG-1028-A"),
    false,
  );
});
test("seed uses canonical records, scopes inventory and derives 8 ready / 5 collected", () => {
  const s = seed();
  assert.equal(
    C.localParcels(s, user).filter((p) => p.collectStatus === "READY").length,
    8,
  );
  assert.equal(
    C.localParcels(s, user).filter((p) => p.collectStatus === "COLLECTED")
      .length,
    5,
  );
  assert.equal(C.prepareCollectDemo(s, user, context), s);
  assert.throws(
    () => C.localParcels(s, { ...user, role: "customer" }),
    /staff/i,
  );
});
test("incoming receipt requires manifest, inspection, shelf capacity and physical storage", () => {
  let s = seed();
  assert.throws(
    () => C.identifyIncoming(s, user, "RANDOM", context),
    /expected|invalid/i,
  );
  s = C.identifyIncoming(s, user, "PKG-1043-A", context);
  const input = {
    parcel: true,
    count: 1,
    seal: true,
    undamaged: true,
    courier: true,
    shelf: "A-01",
    stored: true,
  };
  assert.throws(
    () =>
      C.receiveAndStore(
        s,
        user,
        "PKG-1043-A",
        { ...input, seal: false },
        context,
      ),
    /inspect|checks/i,
  );
  assert.throws(
    () =>
      C.receiveAndStore(
        s,
        user,
        "PKG-1043-A",
        { ...input, shelf: "B-04" },
        context,
      ),
    /capacity|available/i,
  );
  s = C.receiveAndStore(s, user, "PKG-1043-A", input, context);
  assert.equal(
    s.parcels.find((p) => p.parcelId === "PKG-1043-A").collectStatus,
    "READY",
  );
  assert.equal(
    s.deliveryAssignments.find((a) => a.parcelId === "PKG-1043-A")
      .currentStatus,
    "HANDOVER_COMPLETED",
  );
  assert.equal(
    s.orders.find((o) => o.id === "SS-1043").status,
    "Ready for Pickup",
  );
  assert.equal(C.receiveAndStore(s, user, "PKG-1043-A", input, context), s);
});
test("received upstream parcels retain the actual order holder rather than a fixture customer", () => {
  let s = seed();
  s.orders.find((o) => o.id === "SS-1043").customerId = "actual-customer";
  s = C.identifyIncoming(s, user, "PKG-1043-A", context);
  s = C.receiveAndStore(
    s,
    user,
    "PKG-1043-A",
    {
      parcel: true,
      count: 1,
      seal: true,
      undamaged: true,
      courier: true,
      shelf: "A-01",
      stored: true,
    },
    context,
  );
  const p = s.parcels.find((p) => p.parcelId === "PKG-1043-A");
  assert.equal(p.collectionCredential.holderId, "actual-customer");
  assert.doesNotThrow(() =>
    C.verifyCollection(s, user, p.collectionCredential.value, null, context),
  );
});
test("receiving rejects a changed manifest count before accepting custody", () => {
  const s = seed();
  s.deliveryAssignments.find((a) => a.parcelId === "PKG-1043-A").packageCount =
    2;
  assert.throws(
    () => C.identifyIncoming(s, user, "PKG-1043-A", context),
    /manifest/,
  );
});
test("verification is separate from physical release, redeem once, update customer tracking", () => {
  let s = C.verifyCollection(
    seed(),
    user,
    "COLLECT-1028-A",
    "PKG-1028-A",
    context,
  );
  assert.equal(
    s.parcels.find((p) => p.parcelId === "PKG-1028-A").collectStatus,
    "READY",
  );
  assert.throws(
    () =>
      C.releaseParcel(
        s,
        user,
        "PKG-1028-A",
        { ...checks, recipient: false },
        context,
      ),
    /checks/i,
  );
  assert.throws(
    () =>
      C.releaseParcel(
        s,
        user,
        "PKG-1028-A",
        { ...checks, holderAnswer: "0000" },
        context,
      ),
    /authorization/i,
  );
  s = C.releaseParcel(s, user, "PKG-1028-A", checks, context);
  const count = s.custodyReceipts.length;
  assert.equal(C.releaseParcel(s, user, "PKG-1028-A", checks, context), s);
  assert.equal(s.custodyReceipts.length, count);
  assert.throws(
    () => C.verifyCollection(s, user, "COLLECT-1028-A", null, context),
    /used|collected/i,
  );
  const o = s.orders.find((o) => o.id === "SS-1028");
  assert.equal(customerTracking(s, o).status, "Collected");
});
test("wrong centre, expired, incoming-purpose and mismatched parcel credentials fail without mutation", () => {
  const s = seed(),
    before = structuredClone(s);
  for (const code of [
    "COLLECT-FOREIGN-A",
    "COLLECT-EXPIRED",
    "INCOMING-1043-A",
    "bogus",
  ])
    assert.throws(() => C.verifyCollection(s, user, code, null, context));
  assert.throws(
    () => C.verifyCollection(s, user, "COLLECT-1032-A", "PKG-1028-A", context),
    /match/i,
  );
  assert.deepEqual(s, before);
});
test("blocking exceptions invalidate verification, preserve custody and cannot be dismissed to release", () => {
  let s = C.verifyCollection(seed(), user, "COLLECT-1028-A", null, context);
  s = C.reportCollectIssue(
    s,
    user,
    "PKG-1028-A",
    { reason: "Damaged parcel", notes: "Seal split" },
    context,
  );
  assert.equal(
    s.parcels.find((p) => p.parcelId === "PKG-1028-A").custody,
    "CENTRE",
  );
  assert.throws(
    () => C.releaseParcel(s, user, "PKG-1028-A", checks, context),
    /hold|exception/i,
  );
  assert.throws(
    () => C.verifyCollection(s, user, "COLLECT-1028-A", null, context),
    /hold|exception/i,
  );
});
test("partial collection leaves siblings and order incomplete; stale contexts/offline/off duty are blocked", () => {
  let s = C.verifyCollection(seed(), user, "COLLECT-1050-A", null, context);
  s = C.releaseParcel(
    s,
    user,
    "PKG-1050-A",
    { ...checks, holderAnswer: "761492" },
    context,
  );
  assert.equal(
    s.parcels.find((p) => p.parcelId === "PKG-1050-B").collectStatus,
    "READY",
  );
  assert.notEqual(s.orders.find((o) => o.id === "SS-1050").status, "Collected");
  s = C.verifyCollection(s, user, "COLLECT-1028-A", null, context);
  assert.throws(
    () => C.setCollectShift(s, user, false, context),
    /unfinished|unresolved/i,
  );
  assert.throws(
    () =>
      C.releaseParcel(s, user, "PKG-1028-A", checks, {
        ...context,
        now: context.now + 600001,
      }),
    /expired/i,
  );
  assert.throws(
    () =>
      C.releaseParcel(s, user, "PKG-1028-A", checks, {
        ...context,
        online: false,
      }),
    /offline|reconnect/i,
  );
});
