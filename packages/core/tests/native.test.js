import { test } from "node:test";
import assert from "node:assert/strict";
import {
  nativeSeed,
  switchProfile,
  setBasket,
  checkout,
  localSignup,
  localSignin,
  workspaceUrl,
  basket,
  saveRetailerStore,
  saveRetailerCollection,
} from "../demo/native.js";
import { createRepository } from "../demo/repository.js";
import * as Smart from "../domain/smartHandoff.js";
import * as Courier from "../domain/courier.js";
import * as Collect from "../domain/collect.js";
const now = 1800000000000;
let n = 0;
const c = { now, online: true, id: (p) => `${p}-${++n}` };
const customer = { id: "customer-demo", name: "Tariro Demo", role: "customer" };
const retailer = {
  id: "retailer-demo",
  sellerId: "boutique",
  role: "retailer",
};
const courier = Courier.courierProfiles[0];
const staff = Collect.collectStaff.find((p) => p.centreId === "gweru");
test("native store edits preserve platform fields and reject real payout details", () => {
  let s = switchProfile(nativeSeed(now), "retailer-demo", true);
  const original = structuredClone(s.stores.boutique);
  s = saveRetailerStore(s, {
    id: "boutique",
    name: "Updated demo boutique",
    description: "Updated local description",
  });
  assert.equal(s.stores.boutique.name, "Updated demo boutique");
  assert.equal(s.stores.boutique.origin, original.origin);
  assert.deepEqual(s.stores.boutique.hours, original.hours);
  assert.throws(
    () => saveRetailerStore(s, { id: "boutique", origin: "Gweru" }),
    /require ShopSure review/,
  );
  assert.throws(
    () =>
      saveRetailerStore(s, {
        id: "boutique",
        payout: {
          method: "Bank transfer",
          reference: "123456789",
          currency: "USD",
        },
      }),
    /fictional reference/,
  );
  assert.throws(
    () =>
      saveRetailerStore(
        { ...s, session: customer },
        { id: "boutique", name: "No access" },
      ),
    /approved store/,
  );
});
test("native store photographs reset to approved artwork without changing store rules", () => {
  const initial = switchProfile(nativeSeed(now), "retailer-demo", true);
  const uploaded = saveRetailerStore(initial, {
    id: "boutique",
    cover: "file:///qa/cover.jpg",
    logo: "file:///qa/logo.png",
  });
  const restored = saveRetailerStore(uploaded, {
    id: "boutique",
    cover: null,
    logo: null,
  });
  assert.equal(restored.stores.boutique.cover, initial.stores.boutique.cover);
  assert.equal(restored.stores.boutique.logo, null);
  assert.equal(uploaded.stores.boutique.cover, "file:///qa/cover.jpg");
  assert.equal(restored.stores.boutique.status, initial.stores.boutique.status);
  assert.equal(restored.stores.boutique.origin, initial.stores.boutique.origin);
  assert.throws(
    () =>
      saveRetailerStore(
        { ...uploaded, session: customer },
        { id: "boutique", cover: null },
      ),
    /approved store/,
  );
  assert.throws(
    () =>
      saveRetailerStore(uploaded, {
        id: "boutique",
        cover: "https://example.test/photo.jpg",
      }),
    /local store photograph/,
  );
});

test("native collections accept only the retailer's own products", () => {
  let s = switchProfile(nativeSeed(now), "retailer-demo", true);
  s = saveRetailerCollection(s, {
    id: "qa-collection",
    name: "QA workwear",
    productIds: ["tailored-blazer", "tailored-blazer"],
  });
  assert.deepEqual(
    s.collections.find((c) => c.id === "qa-collection").productIds,
    ["tailored-blazer"],
  );
  assert.throws(
    () =>
      saveRetailerCollection(s, {
        id: "qa-collection",
        name: "QA workwear",
        productIds: ["not-owned-product"],
      }),
    /own/i,
  );
});
function purchase() {
  let s = nativeSeed(now);
  s.session = customer;
  const p = s.catalog.find((p) => p.id === "tailored-blazer"),
    v = p.variants.find((v) => v.stock > 0);
  s = setBasket(s, [
    { id: p.id, sku: v.sku, key: v.sku, color: v.color, size: v.size, qty: 1 },
  ]);
  return checkout(s, "Gweru", "pickup", "", c);
}
test("native customer order traverses existing retailer, courier and Collect custody rules", () => {
  let s = purchase(),
    id = s.orders[0].id;
  s = Smart.retailerConfirm(s, retailer, id, c);
  s = Smart.retailerReady(s, retailer, id, c);
  s = Courier.readyForCourierDemo(s, retailer, id, c);
  const batch = s.pickupBatches.find((b) =>
    b.collectionItems.some((i) => i.orderId === id),
  );
  s = Courier.arrival(s, courier, batch.batchId);
  assert.throws(() =>
    Courier.validateCode(s, courier, batch.batchId, "INCOMING-wrong", c),
  );
  s = Courier.validateCode(
    s,
    courier,
    batch.batchId,
    batch.credential.manualCode,
    c,
  );
  s = Courier.inspectGoods(
    s,
    courier,
    batch.batchId,
    batch.collectionItems.map((i) => ({
      itemId: i.itemId,
      acceptedQuantity: i.expectedQuantity,
      condition: "Good",
    })),
    c,
  );
  s = Courier.acceptGoods(s, courier, batch.batchId, c);
  assert.equal(s.custodyReceipts.length, 0);
  s = Smart.acknowledgeHandoff(s, retailer, batch.batchId, c);
  s = Courier.createHubTask(s, courier, batch.batchId);
  let task = Courier.assignmentsFor(s, courier).find(
    (a) => a.assignmentType === "HUB_DROPOFF",
  );
  for (let i = 0; i < 3; i++) {
    s = Courier.movementAction(s, courier, task.assignmentId, "ARRIVE", {
      ...c,
      sealVerified: true,
    });
    s = Courier.movementAction(
      s,
      courier,
      task.assignmentId,
      "ACKNOWLEDGE_DEMO",
      c,
    );
    s = Courier.prepareNextMovement(s, courier, task.assignmentId, c);
    task = Courier.assignmentsFor(s, courier).find(
      (a) => a.currentStatus === "IN_TRANSIT",
    );
  }
  s = Courier.movementAction(s, courier, task.assignmentId, "ARRIVE", {
    ...c,
    sealVerified: true,
  });
  const p = s.parcels.find((p) => p.orderId === id);
  s = Collect.identifyIncoming(s, staff, p.incomingCode, c);
  const shelf = Collect.shelfAvailability(s, staff, p.packageType).find(
    (l) => l.available,
  );
  s = Collect.receiveAndStore(
    s,
    staff,
    p.parcelId,
    {
      parcel: true,
      seal: true,
      undamaged: true,
      courier: true,
      count: 1,
      stored: true,
      shelf: shelf.locationId,
    },
    c,
  );
  const ready = s.parcels.find((x) => x.parcelId === p.parcelId);
  assert.throws(() =>
    Collect.verifyCollection(s, staff, p.incomingCode, p.parcelId, c),
  );
  s = Collect.verifyCollection(
    s,
    staff,
    ready.collectionCredential.value,
    p.parcelId,
    c,
  );
  assert.equal(
    s.parcels.find((x) => x.parcelId === p.parcelId).collectStatus,
    "READY",
  );
  assert.throws(() =>
    Collect.releaseParcel(
      s,
      staff,
      p.parcelId,
      { parcel: true, condition: true, recipient: true, holderAnswer: "wrong" },
      c,
    ),
  );
  s = Collect.releaseParcel(
    s,
    staff,
    p.parcelId,
    {
      parcel: true,
      condition: true,
      recipient: true,
      holderAnswer: ready.collectionCredential.holderAnswer,
    },
    c,
  );
  assert.equal(s.orders.find((o) => o.id === id).status, "Collected");
  const count = s.custodyEvents.length;
  s = Collect.releaseParcel(s, staff, p.parcelId, {}, c);
  assert.equal(s.custodyEvents.length, count);
  assert.throws(() =>
    Collect.verifyCollection(
      s,
      staff,
      ready.collectionCredential.value,
      p.parcelId,
      c,
    ),
  );
});
test("local accounts remain separated and privileged profiles require development mode", () => {
  let s = nativeSeed(now);
  s.baskets.guest = [{ id: "guest-item" }];
  s = localSignup(
    s,
    {
      id: "local-1",
      name: "Demo",
      email: "test@example.com",
      password: "demo-only",
    },
    { salt: "salt", hash: "hash" },
  );
  assert.equal(basket(s).length, 1);
  assert.equal(JSON.stringify(s.accounts).includes("demo-only"), false);
  s = switchProfile(s, "retailer-demo", true);
  assert.equal(basket(s).length, 0);
  assert.throws(() => switchProfile(s, "admin-demo", false));
  assert.throws(() => localSignin(s, "test@example.com", "wrong"));
  s = localSignin(s, "test@example.com", "hash");
  assert.equal(basket(s).length, 1);
});
test("repository serializes concurrent writes and does not publish failed persistence", async () => {
  let raw = null,
    fail = false;
  const storage = {
    getItem: async () => raw,
    setItem: async (_, v) => {
      if (fail) throw Error("disk full");
      raw = v;
    },
  };
  const repo = createRepository(storage, () => nativeSeed(now));
  await repo.load();
  await Promise.all([
    repo.commit((s) => ({ ...s, counter: 1 })),
    repo.commit((s) => ({ ...s, counter: s.counter + 1 })),
  ]);
  assert.equal(repo.snapshot().counter, 2);
  fail = true;
  await assert.rejects(repo.commit((s) => ({ ...s, counter: 3 })));
  assert.equal(repo.snapshot().counter, 2);
  fail = false;
  const reopened = createRepository(storage, () => {
    throw Error("must not reseed");
  });
  await reopened.load();
  assert.equal(reopened.snapshot().counter, 2);
});
test("signup cannot reuse provisioned identities or grant a requested staff role", () => {
  const s = nativeSeed(now),
    input = {
      name: "QA customer",
      email: "qa@example.invalid",
      password: "demo-only",
      id: "admin-demo",
      role: "superadmin",
    },
    credential = { salt: "salt", hash: "hash" };
  assert.throws(() => localSignup(s, input, credential));
  const next = localSignup(s, { ...input, id: "local-customer" }, credential);
  assert.equal(next.session.role, "customer");
  assert.throws(() =>
    localSignup(
      next,
      { ...input, id: "local-customer", email: "another@example.invalid" },
      credential,
    ),
  );
});
test("native checkout retains configured collection hubs and shared home-address validation", () => {
  let s = purchase();
  const p = s.catalog.find((p) => p.id === "tailored-blazer"),
    v = p.variants.find((v) => v.stock > 0);
  s = setBasket(s, [
    { id: p.id, sku: v.sku, key: v.sku, color: v.color, size: v.size, qty: 1 },
  ]);
  assert.throws(() => checkout(s, "Gweru", "home", "unvalidated street", c));
  assert.throws(() =>
    checkout(
      s,
      "Gweru",
      "home",
      {
        name: "Demo",
        street: "123 Demo Street",
        phone: "0999999999",
        area: "unknown",
      },
      c,
    ),
  );
  const delivered = checkout(
    s,
    "Gweru",
    "home",
    {
      name: "Demo",
      street: "123 Demo Street",
      phone: "0999999999",
      area: "gweru-central",
    },
    c,
  );
  assert.equal(delivered.orders[0].deliveryAddress.area, "gweru-central");
  assert.equal(delivered.orders[0].payment, "DEMO_NO_PAYMENT");
  const pickup = checkout(s, "Harare", "pickup", {}, c);
  assert.equal(pickup.orders[0].centreId, "harare");
});
test("workspace URL rejects phone localhost and public insecure launch", () => {
  assert.throws(() => workspaceUrl("http://localhost:5173", "admin", true));
  assert.throws(() => workspaceUrl("http://example.com", "admin", false));
  assert.throws(() => workspaceUrl("https://example.com", "customer", true));
  assert.equal(
    workspaceUrl("https://example.com/?credential=secret", "superadmin", false),
    "https://example.com/control",
  );
});

test("home delivery stays out of Collection Centre intake and completes only after recipient acknowledgment", () => {
  let s = purchase();
  const id = s.orders[0].id;
  s.orders[0] = {
    ...s.orders[0],
    method: "home",
    centreId: null,
    town: "Gweru",
    address: "123 Demo Street, Gweru",
  };
  s = Smart.retailerConfirm(s, retailer, id, c);
  s = Smart.retailerReady(s, retailer, id, c);
  s = Courier.readyForCourierDemo(s, retailer, id, c);
  const b = s.pickupBatches.find((b) =>
    b.collectionItems.some((i) => i.orderId === id),
  );
  s = Courier.arrival(s, courier, b.batchId);
  s = Courier.validateCode(s, courier, b.batchId, b.credential.manualCode, c);
  s = Courier.inspectGoods(
    s,
    courier,
    b.batchId,
    b.collectionItems.map((i) => ({
      itemId: i.itemId,
      acceptedQuantity: i.expectedQuantity,
      condition: "Good",
    })),
    c,
  );
  s = Courier.acceptGoods(s, courier, b.batchId, c);
  s = Smart.acknowledgeHandoff(s, retailer, b.batchId, c);
  s = Courier.createHubTask(s, courier, b.batchId);
  let task = Courier.assignmentsFor(s, courier).find(
    (a) => a.assignmentType === "HUB_DROPOFF",
  );
  for (let i = 0; i < 3; i++) {
    s = Courier.movementAction(s, courier, task.assignmentId, "ARRIVE", {
      ...c,
      sealVerified: true,
    });
    s = Courier.movementAction(
      s,
      courier,
      task.assignmentId,
      "ACKNOWLEDGE_DEMO",
      c,
    );
    s = Courier.prepareNextMovement(s, courier, task.assignmentId, c);
    task = Courier.assignmentsFor(s, courier).find(
      (a) => a.currentStatus === "IN_TRANSIT",
    );
  }
  assert.equal(task.assignmentType, "CUSTOMER_DELIVERY");
  assert.equal(s.orders.find((o) => o.id === id).status, "Out for Delivery");
  assert.equal(
    s.parcels.filter((p) => p.orderId === id && p.collectStatus).length,
    0,
  );
  s = Courier.movementAction(s, courier, task.assignmentId, "ARRIVE", {
    ...c,
    sealVerified: true,
  });
  assert.equal(s.orders.find((o) => o.id === id).status, "Out for Delivery");
  s = Courier.movementAction(
    s,
    courier,
    task.assignmentId,
    "ACKNOWLEDGE_DEMO",
    c,
  );
  assert.equal(s.orders.find((o) => o.id === id).status, "Delivered");
});

test("recovery reset persists a fresh seed and serializes behind pending saves", async () => {
  let raw = "broken";
  const storage = {
    getItem: async () => raw,
    setItem: async (_, value) => {
      raw = value;
    },
  };
  const repo = createRepository(storage, () => nativeSeed(now));
  await assert.rejects(repo.load());
  await repo.reset();
  await repo.commit((s) => ({ ...s, onboarded: true }));
  const reopened = createRepository(storage, () => {
    throw Error("unexpected reseed");
  });
  await reopened.load();
  assert.equal(reopened.snapshot().onboarded, true);
});
