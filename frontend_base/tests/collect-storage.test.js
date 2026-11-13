import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../src/domain/collect.js";
import { initializeSmartHandoff } from "../src/domain/smartHandoff.js";
const user = { id: "collect-kadoma-demo", role: "pickup", centreId: "kadoma" };
const gweru = { id: "pickup-demo", role: "pickup", centreId: "gweru" };
const clock = { now: Date.UTC(2026, 10, 13, 8), online: true };
const seed = () =>
  C.prepareCollectDemo(initializeSmartHandoff({ orders: [] }), user, clock);
const inspected = {
  parcel: true,
  seal: true,
  undamaged: true,
  courier: true,
  count: 1,
  stored: true,
  shelf: "A-01",
};
test("closed centres and cross-centre parcel actions reject without custody changes", () => {
  const s = seed(),
    before = structuredClone(s);
  assert.throws(
    () => C.receiveAndStore(s, user, "not-a-parcel", inspected, clock),
    (e) => e.code === "WRONG_CENTRE",
  );
  s.collectionCentres.find((c) => c.centreId === "kadoma").operationalStatus =
    "UNAVAILABLE";
  assert.throws(
    () => C.verifyCollection(s, user, "COLLECT-1028-A", null, clock),
    (e) => e.code === "CENTRE_UNAVAILABLE",
  );
  assert.deepEqual(s.custodyEvents, before.custodyEvents);
  const foreign = seed();
  foreign.parcels.find((p) => p.parcelId === "PKG-1043-A").centreId = "gweru";
  assert.throws(
    () => C.identifyIncoming(foreign, user, "PKG-1043-A", clock),
    (e) => e.code === "WRONG_CENTRE",
  );
});
test("storage migration creates separate centre layouts and exact active assignments once", () => {
  const s = seed();
  assert.equal(s.collectStorageVersion, 1);
  assert.notDeepEqual(
    C.shelfAvailability(s, user).map((x) => x.id),
    C.shelfAvailability(s, gweru).map((x) => x.id),
  );
  assert.equal(
    s.parcelStorageAssignments.filter((a) => a.assignmentStatus === "ACTIVE")
      .length,
    8,
  );
  assert.equal(
    s.storageLocations.find(
      (l) => l.centreId === "kadoma" && l.displayCode === "B-04",
    ).occupiedCapacity,
    1,
  );
  assert.equal(C.prepareCollectDemo(s, user, clock), s);
});
test("receiving persists a scoped assignment, notification and receipt with stable operation identity", () => {
  let s = C.identifyIncoming(seed(), user, "PKG-1043-A", clock);
  s = C.receiveAndStore(
    s,
    user,
    "PKG-1043-A",
    { ...inspected, operationId: "receive-1043" },
    clock,
  );
  const a = s.parcelStorageAssignments.find(
    (a) => a.parcelId === "PKG-1043-A" && a.assignmentStatus === "ACTIVE",
  );
  assert.equal(a.assignedBy, user.id);
  assert.equal(a.assignedAt, clock.now);
  assert.equal(a.centreId, "kadoma");
  assert.equal(
    s.notifications.filter(
      (n) => n.parcelId === "PKG-1043-A" && n.type === "COLLECTION_READY",
    ).length,
    1,
  );
  assert.equal(
    C.receiveAndStore(
      s,
      user,
      "PKG-1043-A",
      { ...inspected, operationId: "receive-1043" },
      clock,
    ),
    s,
  );
});
test("storage rejects foreign, unavailable, incompatible and full locations", () => {
  const s = C.identifyIncoming(seed(), user, "PKG-1043-A", clock);
  for (const shelf of ["gweru:A-01", "B-04", "C-03", "NO-SHELF"])
    assert.throws(() =>
      C.receiveAndStore(s, user, "PKG-1043-A", { ...inspected, shelf }, clock),
    );
  const manager = { id: "admin-demo", role: "admin" };
  const closed = C.configureCollectStorage(
    s,
    manager,
    { locationId: "kadoma:A-01", status: "UNAVAILABLE" },
    clock,
  );
  assert.throws(
    () => C.receiveAndStore(closed, user, "PKG-1043-A", inspected, clock),
    /available|unavailable/i,
  );
  assert.throws(
    () =>
      C.configureCollectStorage(
        s,
        user,
        { locationId: "kadoma:A-01", capacity: 20 },
        clock,
      ),
    /management|admin/i,
  );
});
test("relocation removes the prior assignment and adds exactly one audited compatible placement", () => {
  let s = seed();
  const input = {
    locationId: "kadoma:B-07",
    physicallyMoved: true,
    operationId: "move-1028",
  };
  s = C.relocateCollectParcel(s, user, "PKG-1028-A", input, clock);
  const assignments = s.parcelStorageAssignments.filter(
    (a) => a.parcelId === "PKG-1028-A",
  );
  assert.equal(
    assignments.filter((a) => a.assignmentStatus === "ACTIVE").length,
    1,
  );
  assert.equal(
    assignments.find((a) => a.assignmentStatus === "REMOVED").removedAt,
    clock.now,
  );
  assert.equal(
    s.custodyEvents.filter((e) => e.type === "STORAGE_RELOCATED").length,
    1,
  );
  assert.equal(C.relocateCollectParcel(s, user, "PKG-1028-A", input, clock), s);
  assert.equal(
    C.shelfAvailability(s, user).find((x) => x.id === "B-04").occupied,
    0,
  );
  assert.throws(
    () =>
      C.relocateCollectParcel(
        s,
        user,
        "PKG-1028-A",
        { ...input, locationId: "kadoma:A-01", operationId: "wrong-size" },
        clock,
      ),
    /fit|type|compatible/i,
  );
});
test("release closes occupancy and repeat requests do not duplicate notifications or receipts", () => {
  let s = C.verifyCollection(seed(), user, "COLLECT-1028-A", null, clock);
  s = C.releaseParcel(
    s,
    user,
    "PKG-1028-A",
    {
      parcel: true,
      condition: true,
      recipient: true,
      holderAnswer: "684219",
      operationId: "release-1028",
    },
    clock,
  );
  assert.equal(
    s.parcelStorageAssignments.filter(
      (a) => a.parcelId === "PKG-1028-A" && a.assignmentStatus === "ACTIVE",
    ).length,
    0,
  );
  assert.equal(
    C.shelfAvailability(s, user).find((x) => x.id === "B-04").occupied,
    0,
  );
  const old = s.custodyReceipts.length;
  assert.equal(C.releaseParcel(s, user, "PKG-1028-A", {}, clock), s);
  assert.equal(s.custodyReceipts.length, old);
});
test("a physical relocation invalidates the earlier release checklist context", () => {
  let s = C.verifyCollection(seed(), user, "COLLECT-1028-A", null, clock);
  s = C.relocateCollectParcel(
    s,
    user,
    "PKG-1028-A",
    {
      locationId: "kadoma:B-07",
      operationId: "move-checked",
      physicallyMoved: true,
    },
    clock,
  );
  assert.throws(
    () =>
      C.releaseParcel(
        s,
        user,
        "PKG-1028-A",
        {
          parcel: true,
          condition: true,
          recipient: true,
          holderAnswer: "684219",
        },
        clock,
      ),
    (e) => e.code === "VALIDATION_EXPIRED",
  );
});
test("competing receipts recheck current capacity rather than overwriting its occupant", () => {
  let s = seed();
  s = C.configureCollectStorage(
    s,
    { id: "admin-demo", role: "admin" },
    { locationId: "kadoma:A-01", capacity: 1 },
    clock,
  );
  s = C.identifyIncoming(s, user, "PKG-1043-A", clock);
  s = C.receiveAndStore(s, user, "PKG-1043-A", inspected, clock);
  s = C.identifyIncoming(s, user, "PKG-1044-A", clock);
  assert.throws(() =>
    C.receiveAndStore(
      s,
      user,
      "PKG-1044-A",
      { ...inspected, packageType: "SMALL" },
      clock,
    ),
  );
  assert.equal(
    s.parcelStorageAssignments.filter(
      (a) =>
        a.storageLocationId === "kadoma:A-01" &&
        a.assignmentStatus === "ACTIVE",
    ).length,
    1,
  );
});
