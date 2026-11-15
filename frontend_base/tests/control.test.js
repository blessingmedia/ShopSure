import test from "node:test";
import assert from "node:assert/strict";
import {
  controlAction,
  configuration,
  accounts,
} from "../src/control/domain.js";
import { hasPlatformAccess } from "../src/domain/platformAccess.js";
import { operationsAction } from "../src/operations/domain.js";
import { refreshMonitoring } from "../src/control/monitoring.js";
import { validateApplication } from "../src/domain/retailerApplication.js";
import { validateListing } from "../src/studio/domain.js";
import { createStudioSeed } from "../src/studio/seed.js";
const owner = {
    id: "superadmin-demo",
    role: "superadmin",
    name: "Platform Oversight",
  },
  admin = { id: "admin-demo", role: "admin" },
  now = 1794740000000;
const act = (s, a, input = {}, u = owner) => controlAction(s, u, a, input, now);
test("Studio accepts an enabled fashion category and rejects the same category by default", () => {
  const product = { ...createStudioSeed(now).catalog[0], category: "Vintage" },
    seller = { role: "retailer", sellerId: product.sellerId };
  assert.throws(() => validateListing(product, seller, "Draft"), /category/);
  assert.equal(
    validateListing(product, seller, "Draft", [
      ...configuration({}).categories,
      "Vintage",
    ]).category,
    "Vintage",
  );
});
test("ordinary Admin cannot mutate privileged invitations or use an old role grant", () => {
  let s = act({}, "invite", {
    name: "Fictional Admin",
    email: "governance@example.test",
    role: "admin",
    scope: "Operations",
  });
  assert.throws(
    () =>
      operationsAction(s, admin, "revoke", {
        id: s.operations.invitations[0].id,
      }),
    /Control/,
  );
  assert.throws(
    () =>
      operationsAction(
        s,
        { id: "invented-admin", role: "admin" },
        "preferences",
        {},
      ),
    /authorized/,
  );
  s = act(s, "request-role", {
    id: admin.id,
    role: "superadmin",
    reason: "Trusted demo owner",
  });
  s = act(s, "decide-role", {
    id: s.control.roleRequests[0].id,
    decision: "Approved",
  });
  assert.throws(
    () => operationsAction(s, admin, "preferences", {}),
    /authorized/,
  );
});
test("monitoring stays unknown without a connection or after provider failure; fixtures are explicit", async () => {
  const unknown = await refreshMonitoring({ now });
  assert.equal(
    unknown.services.filter((s) => s.status === "Operational").length,
    0,
  );
  const failed = await refreshMonitoring({
    now,
    adapter: async () => {
      throw Error("provider failure");
    },
  });
  assert.equal(
    failed.services.every((s) => s.status === "Unknown"),
    true,
  );
  assert.ok(failed.error);
  const partial = await refreshMonitoring({
    now,
    adapter: async () => ({
      services: [{ name: "Orders", status: "Operational", checkedAt: now }],
    }),
  });
  assert.equal(
    partial.services.find((s) => s.name === "Catalog").status,
    "Unknown",
  );
  const fixture = await refreshMonitoring({ now, fixture: true });
  assert.equal(fixture.fixture, true);
  assert.equal(fixture.incidents[0].status, "Investigating");
});
test("active categories cannot disappear and unused categories can be enabled", () => {
  const s = { catalog: [{ id: "p", category: "Women", status: "Published" }] };
  assert.throws(
    () =>
      act(s, "configuration", {
        version: 1,
        values: { ...configuration(s), categories: ["Vintage"] },
      }),
    /migration/,
  );
  const n = act(s, "configuration", {
    version: 1,
    values: {
      ...configuration(s),
      categories: [...configuration(s).categories, "Vintage"],
    },
  });
  assert.ok(configuration(n).categories.includes("Vintage"));
});
test("retailer onboarding observes a configured age requirement", () => {
  const draft = {
    name: "Fictional Boutique",
    origin: "Harare",
    documentType: "Demo ID",
    documentSelected: true,
    selfieChecked: true,
    dob: "2006-01-01",
  };
  assert.equal(validateApplication(draft, new Date(now), 18).status, "Pending");
  assert.throws(() => validateApplication(draft, new Date(now), 21), /21/);
});
test("Control rejects customer/Admin sessions and never allows self suspension", () => {
  for (const u of [
    admin,
    { id: "customer-demo", role: "customer" },
    { ...owner, expiresAt: 1 },
  ])
    assert.throws(
      () => act({}, "start-review", { id: admin.id }, u),
      /Superadmin/,
    );
  assert.throws(
    () =>
      act({}, "account-status", {
        id: owner.id,
        status: "Suspended",
        reason: "test",
      }),
    /own privileged/,
  );
});
test("administrator invitation is pending until explicit valid demo acceptance", () => {
  let s = act({}, "invite", {
    name: "Fictional Reviewer",
    email: "reviewer@example.test",
    role: "admin",
    scope: "Operations",
  });
  const i = s.operations.invitations[0];
  assert.equal(i.status, "Pending");
  assert.equal(accounts(s).length, accounts({}).length);
  s = act(s, "accept-invitation", { id: i.id });
  const a = accounts(s).find(
    (a) => a.id === s.operations.invitations[0].accountId,
  );
  assert.equal(a.role, "admin");
  assert.equal(a.status, "Active");
  assert.equal(s.control.audit.length, 2);
  assert.throws(
    () => act(s, "accept-invitation", { id: i.id }),
    /no longer pending/,
  );
});
test("expired invites cannot activate; resend and revocation are audited", () => {
  let s = act({}, "invite", {
      name: "Fictional Reviewer",
      email: "reviewer@example.test",
      role: "admin",
      scope: "Operations",
    }),
    id = s.operations.invitations[0].id;
  s.operations.invitations[0].expiresAt = 1;
  assert.throws(() => act(s, "accept-invitation", { id }), /expired/);
  s = act(s, "resend-invitation", { id });
  s = act(s, "revoke-invitation", { id });
  assert.equal(s.operations.invitations[0].status, "Revoked");
});
test("role requests do not grant access until explicit review and invalidate stale roles", () => {
  let s = act({}, "request-role", {
    id: admin.id,
    role: "superadmin",
    reason: "Second trusted demo owner",
  });
  assert.equal(accounts(s).find((a) => a.id === admin.id).role, "admin");
  assert.equal(hasPlatformAccess(s, admin), true);
  s = act(s, "decide-role", {
    id: s.control.roleRequests[0].id,
    decision: "Approved",
  });
  assert.equal(hasPlatformAccess(s, admin), false);
  assert.equal(hasPlatformAccess(s, { ...admin, role: "superadmin" }), true);
  assert.throws(
    () =>
      act(s, "decide-role", {
        id: s.control.roleRequests[0].id,
        decision: "Approved",
      }),
    /no longer pending/,
  );
});
test("suspending an admin immediately removes shared workspace access and reactivation restores it", () => {
  let s = act({}, "account-status", {
    id: admin.id,
    status: "Suspended",
    reason: "Demo access review",
  });
  assert.equal(hasPlatformAccess(s, admin), false);
  s = act(s, "account-status", {
    id: admin.id,
    status: "Active",
    reason: "Review complete",
  });
  assert.equal(hasPlatformAccess(s, admin), true);
});
test("last active owner is protected even when acting from another authorized owner", () => {
  let s = act({}, "request-role", {
    id: admin.id,
    role: "superadmin",
    reason: "Trusted owner",
  });
  s = act(s, "decide-role", {
    id: s.control.roleRequests[0].id,
    decision: "Approved",
  });
  const other = { ...admin, role: "superadmin" };
  s = act(
    s,
    "account-status",
    { id: owner.id, status: "Suspended", reason: "Review" },
    other,
  );
  assert.throws(
    () =>
      act(
        s,
        "account-status",
        { id: other.id, status: "Suspended", reason: "Review" },
        other,
      ),
    /own privileged/,
  );
  assert.throws(
    () => act(s, "configuration", { version: 1, values: configuration(s) }),
    /Superadmin/,
  );
});
test("configuration validates constraints, increments version and rejects concurrent stale saves", () => {
  let s = act({}, "configuration", {
    version: 1,
    values: {
      ...configuration({}),
      marketplaceStatus: "Paused",
      reviewHours: 72,
    },
  });
  assert.equal(configuration(s).marketplaceStatus, "Paused");
  assert.equal(s.control.configuration.version, 2);
  assert.throws(
    () => act(s, "configuration", { version: 1, values: configuration(s) }),
    /another tab/,
  );
  for (const values of [
    { minimumAge: 17 },
    { verificationRequired: false },
    { currency: "BTC" },
    { corridor: "Unapproved" },
    { reviewHours: 0 },
    { approvalRequired: false },
  ])
    assert.throws(() =>
      act(s, "configuration", {
        version: 2,
        values: { ...configuration(s), ...values },
      }),
    );
});
test("review lifecycle records notes/history and revocation affects existing pickup staff", () => {
  const a = accounts({}).find((a) => a.role === "pickup");
  let s = act({}, "start-review", { id: a.id }),
    id = s.control.reviews[0].id;
  s = act(s, "review", {
    id,
    decision: "Change requested",
    notes: "Verify centre scope",
  });
  assert.equal(s.control.reviews[0].status, "Change requested");
  s = act(s, "review", {
    id,
    decision: "Access revoked",
    notes: "Demo assignment ended",
  });
  assert.equal(hasPlatformAccess(s, a), false);
  assert.equal(s.control.reviews[0].history.length, 2);
  assert.equal(s.control.audit.length, 3);
});
