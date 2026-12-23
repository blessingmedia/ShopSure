import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import test from "node:test";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";
import {
  confirmPilotCheckout,
  pilotConfirmation,
  pilotQuoteInput,
} from "../src/pilot-checkout.js";

const secret = randomBytes(32).toString("hex");
const orderId = "db71913a-fade-4efe-b769-1eb06a8f170a";
const quoteId = "11111111-1111-4111-8111-111111111111";
const variantId = "22222222-2222-4222-8222-222222222222";
const retailerId = "33333333-3333-4333-8333-333333333333";
const siteId = "44444444-4444-4444-8444-444444444444";

const disabledBaseEnv = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://fixture:fixture@localhost/fixture",
  BETTER_AUTH_URL: "https://api.example.invalid",
  BETTER_AUTH_SECRET: secret,
  STAFF_CONTROL_ORIGIN: "https://control.example.invalid",
  STAFF_OPERATOR_ORIGIN: "https://operator.example.invalid",
  TRUSTED_ORIGINS:
    "https://control.example.invalid,https://operator.example.invalid,shopsure://",
  TURNSTILE_SECRET_KEY: "synthetic-non-dummy-turnstile-key",
  PAYNOW_MODE: "disabled",
};

function signQuote(customerId, qId, expiresAt, data) {
  return createHmac("sha256", secret)
    .update(
      JSON.stringify([
        "shopsure-pilot-quote-v1",
        customerId,
        qId,
        expiresAt,
        data,
      ]),
    )
    .digest("hex");
}

function makeUnusedPool() {
  return {
    async query() {
      assert.fail(
        "Unexpected database query while payment sandbox is disabled",
      );
    },
    async connect() {
      assert.fail(
        "Unexpected database connect while payment sandbox is disabled",
      );
    },
  };
}

for (const [label, env] of [
  ["Paynow disabled in production", disabledBaseEnv],
  ["Paynow disabled in test", { ...disabledBaseEnv, NODE_ENV: "test" }],
  [
    "Paynow sandbox flag set in production",
    {
      ...disabledBaseEnv,
      PAYNOW_MODE: "sandbox",
      PAYNOW_INTEGRATION_ID: "12345",
      PAYNOW_INTEGRATION_KEY: "fixture-key",
      PAYNOW_TEST_EMAIL: "buyer@example.invalid",
    },
  ],
]) {
  test(`direct payment routes stay closed with zero provider calls (${label})`, async () => {
    let providerCalls = 0;
    const config = readConfig(env);
    const app = createApp({
      config,
      pool: makeUnusedPool(),
      log: () => {},
      fetcher: async () => {
        providerCalls++;
        throw new Error("Provider must never be called");
      },
    });

    const checkout = await app.request("/api/checkout", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-shopsure-request": "1",
      },
      body: JSON.stringify({ key: quoteId }),
    });
    assert.equal(checkout.status, 503);
    const checkoutBody = await checkout.json();
    assert.equal(checkoutBody.error, "sandbox_unavailable");
    assert.equal(checkoutBody.code, "sandbox_unavailable");

    const callback = await app.request("/api/payments/paynow/callback", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "status=Paid&reference=" + orderId,
    });
    assert.equal(callback.status, 503);
    const callbackBody = await callback.json();
    assert.equal(callbackBody.error, "sandbox_unavailable");
    assert.equal(callbackBody.code, "sandbox_unavailable");

    const reconcile = await app.request(`/api/orders/${orderId}/payment`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-shopsure-request": "1",
      },
      body: "{}",
    });
    assert.equal(reconcile.status, 503);
    const reconcileBody = await reconcile.json();
    assert.equal(reconcileBody.error, "sandbox_unavailable");
    assert.equal(reconcileBody.code, "sandbox_unavailable");

    const paymentReturn = await app.request(
      `/payments/return?reference=${orderId}&status=Paid`,
    );
    assert.equal(paymentReturn.status, 200);
    assert.match(await paymentReturn.text(), /return to shopsure/i);
    assert.equal(providerCalls, 0);
  });
}

test("pilot checkout schemas reject injected payment status, paid flags, or client totals", () => {
  const details = {
    recipient: "Tariro Moyo",
    phone: "+263771234567",
    method: "pickup",
  };
  const validConfirm = {
    details,
    idempotency_key: quoteId,
    quote_id: quoteId,
    expires_at: Date.now() + 60_000,
    quote_signature: "a".repeat(64),
  };
  assert.equal(pilotConfirmation.safeParse(validConfirm).success, true);
  for (const extra of [
    { status: "paid" },
    { paid: true },
    { total_minor: 0 },
    { subtotal_minor: 0 },
    { payment_url: "https://evil.example/pay" },
    { mode: "paid" },
  ]) {
    assert.equal(
      pilotConfirmation.safeParse({ ...validConfirm, ...extra }).success,
      false,
      `Expected pilotConfirmation to reject ${JSON.stringify(extra)}`,
    );
    assert.equal(
      pilotQuoteInput.safeParse({ ...details, ...extra }).success,
      false,
      `Expected pilotQuoteInput to reject ${JSON.stringify(extra)}`,
    );
  }
});

function pilotPool({ prior = null, stock = 5 } = {}) {
  const effects = {
    orderInserts: 0,
    pickupInserts: 0,
    stockUpdates: 0,
    cartDeletes: 0,
    audits: 0,
  };
  const pool = {
    async connect() {
      return this;
    },
    release() {},
    async query(sql) {
      if (
        /^(begin|commit|rollback)$/i.test(sql.trim()) ||
        sql.includes("set_config") ||
        sql.includes("pg_advisory_xact_lock")
      ) {
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes("from shopsure.pilot_orders")) {
        return { rows: prior ? [prior] : [], rowCount: prior ? 1 : 0 };
      }
      if (sql.includes("from shopsure.retailers")) {
        return { rows: [{ id: retailerId }], rowCount: 1 };
      }
      if (sql.includes("from shopsure.cart_items c join shopsure.variants")) {
        return {
          rows: [
            {
              id: variantId,
              image_key: "img-1",
              name: "Cotton Tee",
              size: "M",
              colour: "Black",
              stock,
              quantity: 1,
              active: true,
              requires_size: true,
              retailer_id: retailerId,
              unit_minor: 1800,
              pickup_site_id: siteId,
              pickup_name: "Harare Centre",
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.startsWith("insert into shopsure.pilot_orders")) {
        effects.orderInserts++;
        return { rows: [{ created_at: new Date("2026-12-23T20:00:00Z") }] };
      }
      if (sql.startsWith("insert into shopsure.pilot_pickups")) {
        effects.pickupInserts++;
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith("update shopsure.variants")) {
        effects.stockUpdates++;
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith("delete from shopsure.cart_items")) {
        effects.cartDeletes++;
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith("insert into shopsure.audit")) {
        effects.audits++;
        return { rows: [], rowCount: 1 };
      }
      assert.fail("Unexpected SQL: " + sql);
    },
  };
  return { pool, effects };
}

test("expired signed quote is rejected before locking cart items or modifying stock", async () => {
  const details = {
    recipient: "Tariro Moyo",
    phone: "+263771234567",
    method: "pickup",
  };
  const expiredAt = Date.now() - 1;
  const snapshot = {
    mode: "no_money_pilot",
    currency: "USD",
    recipient: details,
    pickup_site: { id: siteId, name: "Harare Centre" },
    subtotal_minor: 1800,
    shipping_minor: 0,
    total_minor: 1800,
    items: [
      {
        variant_id: variantId,
        name: "Cotton Tee",
        size: "M",
        colour: "Black",
        quantity: 1,
        unit_minor: 1800,
      },
    ],
  };
  const { pool, effects } = pilotPool();
  await assert.rejects(
    confirmPilotCheckout(
      pool,
      secret,
      "customer-a",
      {
        details,
        idempotency_key: quoteId,
        quote_id: quoteId,
        expires_at: expiredAt,
        quote_signature: signQuote("customer-a", quoteId, expiredAt, snapshot),
      },
      null,
      false,
    ),
    { code: "pilot_quote_expired" },
  );
  assert.deepEqual(effects, {
    orderInserts: 0,
    pickupInserts: 0,
    stockUpdates: 0,
    cartDeletes: 0,
    audits: 0,
  });
});

test("duplicate pilot confirmation returns original order once and rejects conflicts or cancellations", async () => {
  const details = {
    recipient: "Tariro Moyo",
    phone: "+263771234567",
    method: "pickup",
  };
  const expiresAt = Date.now() + 60_000;
  const snapshot = {
    mode: "no_money_pilot",
    currency: "USD",
    recipient: details,
    pickup_site: { id: siteId, name: "Harare Centre" },
    subtotal_minor: 1800,
    shipping_minor: 0,
    total_minor: 1800,
    items: [
      {
        variant_id: variantId,
        name: "Cotton Tee",
        size: "M",
        colour: "Black",
        quantity: 1,
        unit_minor: 1800,
      },
    ],
  };
  const sig = signQuote("customer-a", quoteId, expiresAt, snapshot);
  const prior = {
    id: orderId,
    snapshot,
    created_at: new Date("2026-12-23T20:00:00Z"),
    canceled_at: null,
    checkout_key: quoteId,
    quote_id: quoteId,
    quote_expires_at: String(expiresAt),
    quote_signature: sig,
  };
  const payload = {
    details,
    idempotency_key: quoteId,
    quote_id: quoteId,
    expires_at: expiresAt,
    quote_signature: sig,
  };

  const replay = pilotPool({ prior });
  const result = await confirmPilotCheckout(
    replay.pool,
    secret,
    "customer-a",
    payload,
    null,
    false,
  );
  assert.equal(result.created, false);
  assert.equal(result.order.id, orderId);
  assert.equal(result.order.mode, "no_money_pilot");
  assert.equal("payment_url" in result.order, false);
  assert.deepEqual(replay.effects, {
    orderInserts: 0,
    pickupInserts: 0,
    stockUpdates: 0,
    cartDeletes: 0,
    audits: 0,
  });

  await assert.rejects(
    confirmPilotCheckout(
      pilotPool({ prior }).pool,
      secret,
      "customer-a",
      { ...payload, details: { ...details, recipient: "Changed Name" } },
      null,
      false,
    ),
    { code: "pilot_checkout_conflict" },
  );

  await assert.rejects(
    confirmPilotCheckout(
      pilotPool({ prior: { ...prior, canceled_at: new Date() } }).pool,
      secret,
      "customer-a",
      payload,
      null,
      false,
    ),
    { code: "pilot_order_canceled" },
  );

  await assert.rejects(
    confirmPilotCheckout(
      pilotPool().pool,
      secret,
      "customer-b",
      payload,
      null,
      false,
    ),
    { code: "pilot_quote_changed" },
  );
});
