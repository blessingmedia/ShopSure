import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { createApp } from "../src/app.js";
import { fulfill, getCustomerOrder, pickupCode } from "../src/commerce.js";
import { readConfig } from "../src/config.js";
import { requireIdentity } from "../src/identity.js";
import { cancelPilotOrder } from "../src/pilot-checkout.js";
import { readPilotPickupCode } from "../src/pilot-fulfilment.js";
import { changeStaffAccess } from "../src/staff-access.js";

const secret = randomBytes(32).toString("hex");
const orderA = "11111111-1111-4111-8111-111111111111";
const siteA = "22222222-2222-4222-8222-222222222222";
const siteB = "33333333-3333-4333-8333-333333333333";
const retailerA = "44444444-4444-4444-8444-444444444444";
const appId = "55555555-5555-4555-8555-555555555555";
const revId = "66666666-6666-4666-8666-666666666666";

function emptyScopedPool(seen = []) {
  return {
    async connect() {
      return this;
    },
    release() {},
    async query(sql, params) {
      seen.push({ sql, params });
      if (
        /^(begin|commit|rollback)$/i.test(sql.trim()) ||
        sql.includes("set_config(") ||
        sql.includes("pg_advisory_xact_lock")
      ) {
        return { rows: [], rowCount: 1 };
      }
      if (
        sql.includes("update ") ||
        sql.includes("delete ") ||
        sql.includes("insert ")
      ) {
        assert.fail("Unexpected mutation on unauthorized request: " + sql);
      }
      return { rows: [], rowCount: 0 };
    },
  };
}

test("customer cannot read, fetch pickup code for, or cancel another customer's order", async () => {
  const seen = [];
  const pool = emptyScopedPool(seen);
  await assert.rejects(() => getCustomerOrder(pool, "customer-b", orderA), {
    status: 404,
    code: "order_not_found",
  });
  await assert.rejects(
    () => readPilotPickupCode(pool, secret, "customer-b", orderA),
    { status: 404, code: "order_not_found" },
  );
  await assert.rejects(() => cancelPilotOrder(pool, "customer-b", orderA), {
    status: 404,
    code: "order_not_found",
  });
  assert.ok(
    seen.some(
      (q) => q.sql.includes("customer_id=$2") && q.params[1] === "customer-b",
    ),
  );
});

test("only superadmin can change staff access assignments", async () => {
  const seen = [];
  const pool = emptyScopedPool(seen);
  await assert.rejects(
    () =>
      changeStaffAccess(
        pool,
        "admin-user",
        "target-user",
        { role: "revoke", expectedVersion: "1" },
        true,
      ),
    { status: 403, code: "access_denied" },
  );
  assert.ok(seen.some((q) => q.sql.includes("role='superadmin'")));
});

test("fulfillment rejects wrong role, wrong collection centre, and wrong release code", async () => {
  const basePool = (orderRow) => ({
    async connect() {
      return this;
    },
    release() {},
    async query(sql) {
      if (/^(begin|commit|rollback)$/i.test(sql.trim())) {
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes("from shopsure.memberships")) {
        return { rows: [{ "?column?": 1 }], rowCount: 1 };
      }
      if (sql.includes("from shopsure.orders where id=")) {
        return { rows: orderRow ? [orderRow] : [], rowCount: orderRow ? 1 : 0 };
      }
      assert.fail("Unexpected mutation on unauthorized fulfillment: " + sql);
    },
  });

  // Wrong role (customer trying to pack)
  await assert.rejects(
    () =>
      fulfill(
        basePool(),
        {
          userId: "cust",
          role: "customer",
          retailerId: null,
          pickupSiteId: null,
        },
        orderA,
        "pack",
        undefined,
        secret,
      ),
    { status: 403, code: "access_denied" },
  );

  // Wrong collection centre (siteB operator trying to ready order at siteA)
  await assert.rejects(
    () =>
      fulfill(
        basePool({
          id: orderA,
          status: "packed",
          retailer_id: retailerA,
          pickup_site_id: siteA,
        }),
        {
          userId: "op-b",
          role: "pickup_operator",
          retailerId: null,
          pickupSiteId: siteB,
        },
        orderA,
        "ready",
        undefined,
        secret,
      ),
    { status: 404, code: "order_not_found" },
  );

  // Wrong pickup release code at the right centre
  const rightCode = pickupCode(secret, orderA);
  const wrongCode = (rightCode[0] === "0" ? "1" : "0") + rightCode.slice(1);
  await assert.rejects(
    () =>
      fulfill(
        basePool({
          id: orderA,
          status: "ready_for_pickup",
          retailer_id: retailerA,
          pickup_site_id: siteA,
        }),
        {
          userId: "op-a",
          role: "pickup_operator",
          retailerId: null,
          pickupSiteId: siteA,
        },
        orderA,
        "release",
        wrongCode,
        secret,
      ),
    { status: 403, code: "invalid_pickup_code" },
  );
});

test("unauthenticated requests cannot reach private orders, documents, or draft outfit photos", async () => {
  const noSessionAuth = { api: { getSession: async () => null } };
  const customerAuth = {
    api: {
      getSession: async () => ({
        user: { id: "cust-a" },
        session: { id: "sess-a" },
      }),
    },
  };
  await assert.rejects(
    () =>
      requireIdentity(noSessionAuth, emptyScopedPool(), new Headers(), [
        "customer",
      ]),
    { status: 401, code: "authentication_required" },
  );
  // Customer membership cannot satisfy staff-only routes
  const customerPool = {
    async query(sql) {
      if (sql.includes("from shopsure.memberships")) {
        return {
          rows: [{ role: "customer", retailer_id: null, pickup_site_id: null }],
        };
      }
      assert.fail("Unexpected query: " + sql);
    },
  };
  await assert.rejects(
    () =>
      requireIdentity(customerAuth, customerPool, new Headers(), [
        "admin",
        "superadmin",
      ]),
    { status: 403, code: "access_denied" },
  );

  // Confirm all 4 private routes fail closed before querying any shopsure.* business table.
  const businessQueries = [];
  const config = readConfig({
    NODE_ENV: "test",
    DATABASE_URL: "postgres://fixture:fixture@localhost/fixture",
    BETTER_AUTH_URL: "http://127.0.0.1:3000",
    BETTER_AUTH_SECRET: secret,
    TRUSTED_ORIGINS: "shopsure://",
    PILOT_RETAILER_ENABLED: "true",
    PILOT_CATALOGUE_ENABLED: "true",
    PILOT_CUSTOMER_STATE_ENABLED: "true",
    TRENDS_ENABLED: "true",
  });
  const app = createApp({
    config,
    log: () => {},
    pool: {
      async connect() {
        return this;
      },
      release() {},
      async query(sql) {
        if (sql.includes("shopsure.")) businessQueries.push(sql);
        return { rows: [], rowCount: 0 };
      },
    },
  });
  for (const path of [
    `/api/orders/${orderA}`,
    "/api/retailer/application",
    `/api/admin/retailer-applications/${appId}/document`,
    `/api/trends/editor/outfits/${appId}/photo/${revId}`,
  ]) {
    const response = await app.request(path);
    assert.ok(
      [401, 500].includes(response.status),
      `Unexpected status ${response.status} for unauthenticated ${path}`,
    );
  }
  assert.deepEqual(businessQueries, []);
});
