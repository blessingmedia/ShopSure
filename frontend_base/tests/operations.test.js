import test from "node:test";
import assert from "node:assert/strict";
import {
  operationsAction,
  reviewRetailer,
  metrics,
  csv,
  eligibleCouriers,
} from "../src/operations/domain.js";
import { initializeSmartHandoff } from "../src/domain/smartHandoff.js";
import { prepareCollectDemo } from "../src/domain/collect.js";
const admin = { id: "admin-demo", role: "admin" };
const state = () =>
  initializeSmartHandoff({
    catalog: [],
    orders: [],
    audit: [],
    notifications: [],
  });
test("operations refuses customer and superadmin sessions", () => {
  for (const role of ["customer", "superadmin"])
    assert.throws(
      () =>
        operationsAction(state(), { id: "admin-demo", role }, "settings", {
          name: "Test",
        }),
      /administrator/,
    );
});
test("retailer approval requires every mandatory check and records decision", () => {
  const application = {
    id: "a",
    status: "Pending",
    documentStatus: "Mock document check",
    identityStatus: "Mock identity/liveness check",
    adultStatus: "Demo document DOB check passed",
  };
  assert.throws(
    () => reviewRetailer(admin, application, "Approved", {}, "Reviewed"),
    /checks/,
  );
  const result = reviewRetailer(
    admin,
    application,
    "Approved",
    {
      documents: true,
      identity: true,
      adult: true,
      category: true,
      products: true,
    },
    "Reviewed",
  );
  assert.equal(result.status, "Approved");
  assert.equal(result.history[0].actor, admin.id);
  assert.throws(
    () => reviewRetailer(admin, application, "Rejected", {}, ""),
    /reason/,
  );
  const more = reviewRetailer(
    admin,
    application,
    "Changes requested",
    {},
    "Please attach registration evidence.",
    "Internal risk assessment — do not send.",
  );
  assert.equal(more.decisionReason, "Please attach registration evidence.");
  assert.equal(more.reviewNotes, "Internal risk assessment — do not send.");
});
test("invitations restrict role, scope, duplicates and terminal lifecycle", () => {
  assert.throws(
    () =>
      operationsAction(state(), admin, "invite", {
        email: "person@example.test",
        role: "superadmin",
        scope: "shopsure",
      }),
    /role/,
  );
  assert.throws(
    () =>
      operationsAction(state(), admin, "invite", {
        email: "person@example.test",
        role: "pickup",
        scope: "unknown",
      }),
    /scope/,
  );
  const s = operationsAction(state(), admin, "invite", {
    email: "person@example.test",
    name: "Demo Staff",
    role: "deliverer",
    scope: "shopsure",
    days: 7,
  });
  const invite = s.operations.invitations[0];
  assert.equal(invite.status, "Pending");
  assert.throws(
    () => operationsAction(s, admin, "invite", { ...invite, days: 7 }),
    /pending/,
  );
  const revoked = operationsAction(s, admin, "revoke", { id: invite.id });
  assert.equal(revoked.operations.invitations[0].status, "Revoked");
  assert.throws(
    () => operationsAction(revoked, admin, "resend", { id: invite.id }),
    /pending|expired/,
  );
});
test("resolving a case requires a reason and never changes custody", () => {
  let s = operationsAction(state(), admin, "case", {
    title: "Damaged packaging",
    description: "Inspect packaging at centre",
    relatedId: "",
    priority: "High",
    category: "Damaged parcels",
  });
  const id = s.operations.cases[0].id;
  assert.throws(
    () => operationsAction(s, admin, "caseUpdate", { id, status: "Resolved" }),
    /resolution/,
  );
  s = operationsAction(s, admin, "caseUpdate", {
    id,
    status: "Resolved",
    note: "Inspected; packaging replaced.",
  });
  assert.equal(s.operations.cases[0].status, "Resolved");
  assert.deepEqual(s.custodyEvents, []);
});
test("derived metrics and safe CSV preserve operational truth", () => {
  const s = {
    ...state(),
    orders: [
      { id: "one", createdAt: Date.now(), status: "Placed", totalCents: 1200 },
    ],
  };
  assert.equal(metrics(s, []).today, 1);
  assert.equal(metrics(s, []).exceptions, 0);
  assert.match(
    csv([{ name: "=SUM(1,2)", note: 'a"b' }], ["name", "note"]),
    /'=SUM/,
  );
  assert.match(csv([{ name: "abc", note: 'a"b' }], ["name", "note"]), /a""b/);
});
test("assignments validate courier scope and preserve pending custody", () => {
  const s = state();
  s.pickupBatches = [
    {
      batchId: "b",
      status: "READY",
      handoffState: "PENDING_COLLECTION",
      pickupLocation: { origin: "Gweru" },
      retailerId: "boutique",
      items: [],
    },
  ];
  assert.equal(eligibleCouriers(s.pickupBatches[0]).length, 1);
  assert.throws(
    () =>
      operationsAction(s, admin, "assign", {
        id: "b",
        courierId: "contract-courier-demo",
      }),
    /eligible/,
  );
  const n = operationsAction(s, admin, "assign", {
    id: "b",
    courierId: "deliverer-demo",
  });
  assert.equal(n.pickupBatches[0].assignedCourierId, "deliverer-demo");
  assert.equal(n.pickupBatches[0].handoffState, "PENDING_COLLECTION");
  assert.equal(n.pickupBatches[0].organizationId, "shopsure");
});
test("Collect fixtures respect an Operations-configured layout and preserve exact storage assignments", () => {
  const configured = operationsAction(state(), admin, "storage", {
    locationId: "kadoma:A-01",
    capacity: 3,
  });
  const collected = prepareCollectDemo(configured, {
    id: "collect-kadoma-demo",
    role: "pickup",
    centreId: "kadoma",
  });
  assert.equal(
    collected.storageLocations.find((l) => l.locationId === "kadoma:A-01")
      .capacity,
    3,
  );
  for (const p of collected.parcels.filter(
    (p) => p.custody === "CENTRE" && p.collectStatus === "READY",
  ))
    assert.equal(
      collected.parcelStorageAssignments.filter(
        (a) => a.parcelId === p.parcelId && a.assignmentStatus === "ACTIVE",
      ).length,
      1,
    );
});
