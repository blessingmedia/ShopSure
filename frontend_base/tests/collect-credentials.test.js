import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../src/domain/collect.js";
import { initializeSmartHandoff } from "../src/domain/smartHandoff.js";
const user = { id: "collect-kadoma-demo", role: "pickup", centreId: "kadoma" };
const clock = { now: Date.UTC(2026, 10, 13, 8), online: true };
const seed = () =>
  C.prepareCollectDemo(initializeSmartHandoff({ orders: [] }), user, clock);
test("collector credentials are independent explicit fixtures, scoped and single use", () => {
  let s = seed();
  const p = s.parcels.find((p) => p.parcelId === "PKG-1028-A");
  assert.equal(p.collectionCredential.holderAnswer, "684219");
  assert.equal(p.collectionCredential.authorizationVersion, 2);
  assert.notEqual(
    p.collectionCredential.holderAnswer,
    p.orderId.replace(/\D/g, ""),
  );
  s = C.verifyCollection(s, user, p.collectionCredential.value, null, clock);
  const checks = {
    parcel: true,
    condition: true,
    recipient: true,
    holderAnswer: "1028",
  };
  assert.throws(
    () => C.releaseParcel(s, user, p.parcelId, checks, clock),
    /authorization/i,
  );
  s = C.releaseParcel(
    s,
    user,
    p.parcelId,
    { ...checks, holderAnswer: "684219" },
    clock,
  );
  assert.throws(
    () =>
      C.verifyCollection(s, user, p.collectionCredential.value, null, clock),
    /already.*used/i,
  );
  assert.equal(
    s.parcels.find((x) => x.parcelId === p.parcelId).collectionCredential
      .redeemedAt,
    clock.now,
  );
});
test("legacy credential migration preserves custody, storage and expiry without reviving redeemed codes", () => {
  let s = seed();
  s.collectAuthorizationVersion = undefined;
  const p = s.parcels.find((p) => p.parcelId === "PKG-1028-A");
  p.collectionCredential.holderAnswer = "1028";
  delete p.collectionCredential.authorizationVersion;
  s.collectVerifications[user.id] = { parcelId: p.parcelId };
  const receipts = structuredClone(s.custodyReceipts),
    assignments = structuredClone(s.parcelStorageAssignments),
    expiry = p.collectionCredential.expiresAt;
  const migrated = C.prepareCollectDemo(s, user, clock);
  assert.equal(migrated.collectAuthorizationVersion, 2);
  assert.equal(
    migrated.parcels.find((x) => x.parcelId === p.parcelId).collectionCredential
      .holderAnswer,
    "684219",
  );
  assert.equal(
    migrated.parcels.find((x) => x.parcelId === p.parcelId).collectionCredential
      .expiresAt,
    expiry,
  );
  assert.deepEqual(migrated.parcelStorageAssignments, assignments);
  assert.deepEqual(migrated.custodyReceipts, receipts);
  assert.deepEqual(migrated.collectVerifications, {});
  assert.equal(C.prepareCollectDemo(migrated, user, clock), migrated);
  const collected = migrated.parcels.find(
    (p) => p.collectStatus === "COLLECTED",
  );
  assert.ok(collected.collectionCredential.redeemedAt);
});

test("unmigrated order-derived secrets are rejected by the domain boundary", () => {
  const s = seed();
  const p = s.parcels.find((p) => p.parcelId === "PKG-1028-A");
  p.collectionCredential.holderAnswer = "1028";
  delete p.collectionCredential.authorizationVersion;
  assert.throws(
    () =>
      C.verifyCollection(s, user, p.collectionCredential.value, null, clock),
    (e) => e.code === "AUTHORIZATION_REFRESH",
  );
});
