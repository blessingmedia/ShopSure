import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import test from "node:test";
import { createPayments } from "../src/payments.js";

const key = randomBytes(32).toString("hex");
const id = "db71913a-fade-4efe-b769-1eb06a8f170a";
const poll = "https://www.paynow.co.zw/Interface/CheckPayment/?guid=fixture";
const paid = {
  reference: id,
  paynowreference: "42",
  amount: "1.25",
  currency: "USD",
  status: "Paid",
  pollurl: poll,
};

function signed(fields) {
  const body = new URLSearchParams(fields);
  const hash = createHash("sha512")
    .update([...body.values()].join("") + key)
    .digest("hex");
  body.set("hash", hash);
  return body.toString();
}

// Count effects at the adapter boundary. PostgreSQL locking is covered separately.
function fixture(...responses) {
  const order = {
    id,
    total_minor: 125,
    status: "awaiting_payment",
    poll_url: poll,
  };
  const effects = { polls: 0, restores: 0, audits: [], updates: 0 };
  const pool = {
    async connect() {
      return this;
    },
    release() {},
    async query(sql, values) {
      if (/select .*from shopsure.orders/.test(sql))
        return { rows: [{ ...order }] };
      if (sql.startsWith("update shopsure.orders")) {
        effects.updates++;
        order.status = values[1];
      } else if (sql.startsWith("update shopsure.variants")) effects.restores++;
      else if (sql.startsWith("insert into shopsure.audit"))
        effects.audits.push(values[1]);
      else if (!/^(begin|commit|rollback|select v.id)/.test(sql))
        assert.fail(sql);
      return { rows: [] };
    },
  };
  const payments = createPayments(
    pool,
    { PAYNOW_INTEGRATION_KEY: key },
    async (url, init) => {
      assert.equal(url, poll);
      assert.equal(init.redirect, "error");
      assert.ok(init.signal instanceof AbortSignal);
      const reply = responses[effects.polls++];
      if (reply instanceof Error) throw reply;
      return new Response(typeof reply === "string" ? reply : signed(reply));
    },
  );
  return {
    payments,
    effects,
    reconcile: () => payments.reconcile(id, "customer"),
  };
}

const missingCurrency = { ...paid };
delete missingCurrency.currency;
for (const [name, response] of [
  ["missing currency", missingCurrency],
  ["wrong currency", { ...paid, currency: "ZWG" }],
  ["duplicate currency", { ...paid, Currency: "ZWG" }],
  ["wrong amount", { ...paid, amount: "1.26" }],
  [
    "wrong reference",
    { ...paid, reference: "ec71913a-fade-4efe-b769-1eb06a8f170a" },
  ],
  ["wrong poll", { ...paid, pollurl: poll + "2" }],
  ["invalid signature", signed(paid).replace("Paid", "Delivered")],
]) {
  test(
    "rejects a poll with " + name + " without touching stock or orders",
    async () => {
      const { reconcile, effects } = fixture(response);
      await assert.rejects(reconcile(), { code: "invalid_provider_response" });
      assert.deepEqual(effects, {
        polls: 1,
        restores: 0,
        audits: [],
        updates: 0,
      });
    },
  );
}

test("forged callback cannot trigger a poll", async () => {
  const { payments, effects } = fixture(paid);
  await assert.rejects(
    payments.callback(signed(paid).replace("Paid", "Cancelled")),
    {
      code: "invalid_payment_message",
    },
  );
  assert.equal(effects.polls, 0);
});

test("a paid callback waits for the poll and a delayed success settles once", async () => {
  const { payments, effects, reconcile } = fixture(
    { ...paid, status: "Created" },
    paid,
  );
  await payments.callback(signed(paid));
  assert.equal(effects.updates, 0);
  await payments.callback(signed(paid));
  await payments.callback(signed(paid));
  assert.equal((await reconcile()).status, "paid");
  assert.deepEqual(effects, {
    polls: 2,
    restores: 0,
    audits: ["payment_confirmed"],
    updates: 1,
  });
});

test("verified cancellation releases reserved stock once", async () => {
  const { reconcile, effects } = fixture({ ...paid, status: "Cancelled" });
  assert.equal((await reconcile()).status, "payment_cancelled");
  assert.equal((await reconcile()).status, "payment_cancelled");
  assert.deepEqual(effects, {
    polls: 1,
    restores: 1,
    audits: ["payment_cancelled"],
    updates: 1,
  });
});

test("poll timeout leaves the original intent pending for a later check", async () => {
  const { reconcile, effects } = fixture(
    new DOMException("Timeout", "TimeoutError"),
    paid,
  );
  await assert.rejects(reconcile(), { code: "payment_provider_unavailable" });
  assert.deepEqual(effects, { polls: 1, restores: 0, audits: [], updates: 0 });
  assert.equal((await reconcile()).status, "paid");
  assert.equal(effects.updates, 1);
});
test("a callback without currency must still reconcile against a signed USD poll", async () => {
  const { payments, effects } = fixture(paid);
  await payments.callback(signed(missingCurrency));
  assert.deepEqual(effects, {
    polls: 1,
    restores: 0,
    audits: ["payment_confirmed"],
    updates: 1,
  });
});

test("an unconfirmed currency cannot release reserved stock on cancellation", async () => {
  const { reconcile, effects } = fixture({
    ...missingCurrency,
    status: "Cancelled",
  });
  await assert.rejects(reconcile(), { code: "invalid_provider_response" });
  assert.deepEqual(effects, { polls: 1, restores: 0, audits: [], updates: 0 });
});
