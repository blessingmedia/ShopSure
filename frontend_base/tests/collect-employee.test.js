import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../src/domain/collect.js";
import { initializeSmartHandoff } from "../src/domain/smartHandoff.js";
const user = { id: "collect-kadoma-demo", role: "pickup", centreId: "kadoma" },
  gweru = { id: "pickup-demo", role: "pickup", centreId: "gweru" },
  clock = { now: Date.UTC(2026, 10, 13, 9), online: true };
const seed = () =>
  C.prepareCollectDemo(initializeSmartHandoff({ orders: [] }), user, clock);
test("employee edits personal details while off duty without changing their assignment", () => {
  const original = seed(),
    off = C.setCollectShift(original, user, false, clock);
  const saved = C.saveCollectEmployeeProfile(
    off,
    user,
    {
      fullName: "Rudo Ncube",
      email: "rudo@example.com",
      phone: "+263 771 234 567",
      avatarUrl: "",
    },
    clock,
  );
  assert.equal(saved.collectEmployeeProfiles[user.id].fullName, "Rudo Ncube");
  assert.equal(saved.collectShifts[user.id], false);
  assert.equal(original.collectEmployeeProfiles?.[user.id], undefined);
  assert.equal(C.employeeProfile(saved, gweru).fullName, "");
  assert.equal(C.employeeProfile(saved, user).centreId, "kadoma");
  assert.throws(
    () =>
      C.saveCollectEmployeeProfile(
        saved,
        user,
        { fullName: "Rudo", centreId: "gweru" },
        clock,
      ),
    /assignment|profile fields/i,
  );
  assert.throws(
    () =>
      C.saveCollectEmployeeProfile(
        saved,
        { ...user, centreId: "gweru" },
        { fullName: "Other" },
        clock,
      ),
    /staff/i,
  );
});
test("employee contact fields and photo sources are validated before persistence", () => {
  const s = seed();
  for (const [field, value] of [
    ["fullName", ""],
    ["email", "broken"],
    ["phone", "abc"],
    ["avatarUrl", "javascript:alert(1)"],
  ])
    assert.throws(() =>
      C.saveCollectEmployeeProfile(
        s,
        user,
        { fullName: "Rudo Ncube", [field]: value },
        clock,
      ),
    );
});
test("staff notifications are centre scoped, private customer notifications stay private, read status is per employee", () => {
  const s = seed();
  s.notifications = [
    {
      id: "private",
      type: "COLLECTION_READY",
      customerId: "customer-demo",
      title: "Private customer message",
    },
  ];
  const list = C.collectNotifications(s, user);
  assert.equal(list.filter((n) => n.kind === "INCOMING").length, 2);
  assert.ok(!list.some((n) => n.id === "private"));
  assert.equal(C.collectNotifications(s, gweru).length, 0);
  const read = C.markCollectNotificationsRead(s, user, [list[0].id], clock);
  assert.equal(
    C.collectNotifications(read, user).find((n) => n.id === list[0].id).read,
    true,
  );
  assert.equal(
    C.collectNotifications(read, user).find((n) => n.id === list[1].id).read,
    false,
  );
  assert.throws(
    () => C.markCollectNotificationsRead(s, gweru, [list[0].id], clock),
    /centre/i,
  );
});
test("new custody events record the employee name without rewriting earlier receipts", () => {
  let s = seed();
  const receipts = structuredClone(s.custodyReceipts);
  s = C.saveCollectEmployeeProfile(s, user, { fullName: "Rudo Ncube" }, clock);
  s = C.verifyCollection(s, user, "COLLECT-1028-A", null, clock);
  s = C.releaseParcel(
    s,
    user,
    "PKG-1028-A",
    { parcel: true, condition: true, recipient: true, holderAnswer: "684219" },
    clock,
  );
  assert.equal(s.custodyReceipts.at(-1).actorName, "Rudo Ncube");
  assert.deepEqual(s.custodyReceipts.slice(0, -1), receipts);
  assert.ok(C.collectNotifications(s, user).some((n) => n.kind === "RELEASED"));
});

test("offline profile and notification changes reject before mutating employee state", () => {
  const s = seed(),
    before = structuredClone(s),
    offline = { ...clock, online: false };
  assert.throws(
    () =>
      C.saveCollectEmployeeProfile(
        s,
        user,
        { fullName: "Rudo Ncube" },
        offline,
      ),
    (e) => e.code === "OFFLINE",
  );
  assert.throws(
    () =>
      C.markCollectNotificationsRead(
        s,
        user,
        C.collectNotifications(s, user).map((n) => n.id),
        offline,
      ),
    (e) => e.code === "OFFLINE",
  );
  assert.deepEqual(s, before);
});
