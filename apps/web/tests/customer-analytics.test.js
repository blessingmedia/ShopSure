import test from "node:test";
import assert from "node:assert/strict";
import {
  recordCustomerEvent,
  customerInsights,
  commerceInsights,
} from "../src/domain/customerAnalytics.js";
const now = Date.UTC(2026, 10, 14, 10),
  day = 86400000;
test("signup records deduplicate and a login never invents a registration", () => {
  let s = {};
  s = recordCustomerEvent(s, {
    type: "login",
    key: "a".repeat(64),
    at: now,
    id: "one",
  });
  assert.equal(customerInsights(s, 30, now).signups, 0);
  s = recordCustomerEvent(s, {
    type: "signup",
    key: "a".repeat(64),
    at: now,
    id: "two",
  });
  s = recordCustomerEvent(s, {
    type: "signup",
    key: "a".repeat(64),
    at: now,
    id: "three",
  });
  assert.equal(customerInsights(s, 30, now).signups, 1);
  assert.equal(s.customerActivity.accounts.length, 1);
  assert.equal(Object.hasOwn(s.customerActivity.accounts[0], "email"), false);
});
test("churn proxy needs a mature cohort and uses the last recorded sign-in", () => {
  assert.equal(customerInsights({}, 30, now).churnPercent, null);
  let s = recordCustomerEvent(
    {},
    { type: "signup", key: "a".repeat(64), at: now - 45 * day, id: "a" },
  );
  s = recordCustomerEvent(s, {
    type: "signup",
    key: "b".repeat(64),
    at: now - 40 * day,
    id: "b",
  });
  s = recordCustomerEvent(s, {
    type: "login",
    key: "b".repeat(64),
    at: now - day,
    id: "c",
  });
  assert.equal(customerInsights(s, 30, now).churnPercent, 50);
  assert.equal(customerInsights(s, 30, now).eligible, 2);
});
test("revenue requires recorded captures and respects refunds; order value is separate", () => {
  const s = {
    orders: [{ id: "o", createdAt: now, totalCents: 5000, status: "Placed" }],
  };
  assert.equal(commerceInsights(s, 30, now).revenueCents, null);
  assert.equal(commerceInsights(s, 30, now).orderValueCents, 5000);
  s.payments = [];
  assert.equal(commerceInsights(s, 30, now).sales, 0);
  assert.equal(commerceInsights(s, 30, now).revenueCents, 0);
  s.payments = [
    { id: "p", orderId: "o", status: "CAPTURED", amountCents: 5000, at: now },
    { id: "r", orderId: "o", status: "REFUNDED", amountCents: 1000, at: now },
  ];
  assert.equal(commerceInsights(s, 30, now).revenueCents, 4000);
  assert.equal(commerceInsights(s, 30, now).sales, 1);
});
