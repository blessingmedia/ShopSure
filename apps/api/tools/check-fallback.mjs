import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { pilotEnvironmentEnabled, readConfig } from "../src/config.js";
import { openDatabase } from "../src/db.js";
const config = readConfig();
const target = new URL(config.DATABASE_URL);
assert.equal(pilotEnvironmentEnabled(config), true);
assert.equal(target.hostname, "127.0.0.1");
assert.equal(target.username, "rollback_owner");
assert.equal(target.pathname, "/shopsure_rollback");
assert.match(process.env.REHEARSAL_PASSWORD ?? "", /^[a-f0-9]{48}$/);
const pool = openDatabase(config);
const primary = 38427,
  rollback = 38428,
  production = 38429;
const details = {
  method: "pickup",
  recipient: "Synthetic buyer",
  phone: "0772123456",
};
const quotePath = "/api/checkout/pilot/quote",
  confirmPath = "/api/checkout/pilot/confirm";
const variant = "d0000000-0000-4000-8000-000000000003";
const Cookie = (headers) =>
  headers
    .getSetCookie()
    .map((x) => x.split(";")[0])
    .join("; ");
async function request(
  port,
  path,
  status = 200,
  { cookie, data, method = data ? "POST" : "GET" } = {},
) {
  const r = await fetch("http://127.0.0.1:" + port + path, {
    method,
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    headers: {
      origin: "shopsure://",
      "content-type": "application/json",
      "x-shopsure-request": "1",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(data),
  });
  const result = await r.json();
  assert.equal(
    r.status,
    status,
    port + " " + path + " " + (result.code ?? result.error ?? ""),
  );
  return {
    body: result,
    cookie: Cookie(r.headers),
    rawCookies: r.headers.getSetCookie(),
  };
}
async function user(port, no) {
  const { cookie, rawCookies } = await request(
    port,
    "/api/auth/sign-in/email",
    200,
    {
      data: {
        email: "customer-" + no + "@example.invalid",
        password: process.env.REHEARSAL_PASSWORD,
      },
    },
  );
  assert.ok(cookie);
  return { cookie, rawCookies };
}
async function totals() {
  const {
    rows: [r],
  } = await pool.query(
    "select (select count(*)::int from shopsure.pilot_orders) as orders,(select count(*)::int from shopsure.audit where action='pilot_order_confirmed') as audit,(select stock from shopsure.variants where id=$1) as stock",
    [variant],
  );
  return r;
}
const ledger = () =>
  pool
    .query(
      "select name,checksum from shopsure_migrations.applied order by name",
    )
    .then((r) => r.rows);
const confirmData = ({ quote_id, expires_at, quote_signature }) => ({
  details,
  quote_id,
  expires_at,
  quote_signature,
  idempotency_key: quote_id,
});
const quote = async (port, cookie, data = details) =>
  (await request(port, quotePath, 200, { cookie, data })).body;
async function bag(port, cookie) {
  return (await request(port, "/api/cart", 200, { cookie })).body;
}
async function resetBag(port, cookie) {
  await request(port, "/api/cart", 200, {
    cookie,
    method: "PUT",
    data: { variantId: variant, quantity: 1 },
  });
}
try {
  const {
    rows: [role],
  } = await pool.query(
    "select rolsuper,rolbypassrls,rolcreaterole,rolcreatedb,pg_has_role(rolname,'shopsure_runtime','MEMBER') as member from pg_roles where rolname='shopsure_rollback_runtime'",
  );
  assert.deepEqual(role, {
    rolsuper: false,
    rolbypassrls: false,
    rolcreaterole: false,
    rolcreatedb: false,
    member: true,
  });
  const baseLedger = await ledger();
  assert.equal(baseLedger.length, 9);
  for (const { name, checksum } of baseLedger) {
    assert.match(name, /^00[1-9]_[a-z_]+\.sql$/);
    const sql = readFileSync(
      new URL("../migrations/" + name, import.meta.url),
      "utf8",
    ).replaceAll("\r\n", "\n");
    assert.equal(
      createHash("sha256").update(sql).digest("hex"),
      checksum,
      name,
    );
  }
  const {
    rows: [rls],
  } = await pool.query(
    "select count(*)::int as count from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='shopsure' and relforcerowsecurity",
  );
  assert.equal(rls.count, 6);
  assert.equal(
    baseLedger.at(-2).checksum,
    "ff6aa40079c9cc06a205250fc8288b83d83bd1ef9b4b9d2cfd0eb184c24750e0",
  );
  assert.equal(
    baseLedger.at(-1).checksum,
    "38465a35c7ef507bebb98fff6d46e748aee966b94277d3a6b5c44aafe713f2e2",
  );
  for (const port of [primary, rollback, production])
    await request(port, "/health/ready");
  assert.equal(
    (await request(primary, "/api/exchange-rate")).body.effectiveRate,
    "40.00090378",
  );
  assert.deepEqual(await totals(), { orders: 0, audit: 0, stock: 20 });
  const first = (await user(primary, "one")).cookie;
  const other = (await user(primary, "two")).cookie;
  const identity = (await request(rollback, "/api/me", 200, { cookie: first }))
    .body;
  assert.equal(identity.role, "customer");
  assert.equal(identity.pilot_checkout, true);
  assert.equal(identity.pilot_retailer, true);
  await request(rollback, "/api/exchange-rate", 404);
  await request(rollback, "/api/checkout", 503, {
    cookie: first,
    data: { key: randomUUID() },
  });
  await request(rollback, "/api/cart", 401);
  assert.equal((await request(rollback, "/api/catalogue")).body.length, 1);
  await resetBag(primary, first);
  const zig = { currency: "ZWG", details };
  const accepted = await quote(primary, first, zig);
  const committed = (
    await request(primary, confirmPath, 201, {
      cookie: first,
      data: confirmData(accepted),
    })
  ).body;
  assert.equal(committed.total_minor, 5000);
  assert.equal(committed.currency, "ZWG");
  assert.equal(committed.canonical_usd.total_minor, 125);
  await resetBag(primary, first);
  await resetBag(primary, other);
  const outstandingZig = await quote(primary, first, zig);
  const outstandingUsd = await quote(primary, other);
  assert.equal(outstandingUsd.currency, "USD");
  const priorBag = await bag(primary, first);
  assert.equal(priorBag.length, 1);
  assert.deepEqual(await bag(rollback, first), priorBag);
  assert.equal(
    (await request(rollback, quotePath, 409, { cookie: first, data: zig })).body
      .code,
    "pilot_zwg_unavailable",
  );
  assert.equal(
    (
      await request(rollback, confirmPath, 409, {
        cookie: first,
        data: confirmData(outstandingZig),
      })
    ).body.code,
    "pilot_quote_changed",
  );
  const replay = (
    await request(rollback, confirmPath, 200, {
      cookie: first,
      data: confirmData(accepted),
    })
  ).body;
  assert.deepEqual(replay, committed);
  assert.deepEqual(await totals(), { orders: 1, audit: 1, stock: 19 });
  assert.deepEqual(await bag(rollback, first), priorBag);
  const history = (
    await request(rollback, "/api/orders", 200, { cookie: first })
  ).body;
  assert.equal(history.length, 1);
  const historical = history[0];
  const historicalDetail = (
    await request(rollback, "/api/orders/" + committed.id, 200, {
      cookie: first,
    })
  ).body;
  for (const item of [historical, historicalDetail]) {
    assert.equal(item.id, committed.id);
    assert.equal(item.currency, "ZWG");
    assert.equal(item.total_minor, 5000);
    assert.equal(item.effective_rate, "40.00090378");
    assert.equal(item.rate_version, committed.rate_version);
    assert.deepEqual(item.canonical_usd, committed.canonical_usd);
  }
  await request(rollback, "/api/orders/" + committed.id, 404, {
    cookie: other,
  });
  const preSwitchUsd = (
    await request(rollback, confirmPath, 201, {
      cookie: other,
      data: confirmData(outstandingUsd),
    })
  ).body;
  assert.equal(preSwitchUsd.currency, "USD");
  assert.equal(preSwitchUsd.total_minor, 125);
  const next = await quote(rollback, first);
  assert.equal(next.currency, "USD");
  const newOrder = (
    await request(rollback, confirmPath, 201, {
      cookie: first,
      data: confirmData(next),
    })
  ).body;
  assert.deepEqual(
    (
      await request(rollback, confirmPath, 200, {
        cookie: first,
        data: confirmData(next),
      })
    ).body,
    newOrder,
  );
  assert.deepEqual(await totals(), { orders: 3, audit: 3, stock: 17 });
  const prod = await user(production, "one");
  const sessionCookie = prod.rawCookies.find((value) =>
    value.startsWith("__Secure-shopsure.session_token="),
  );
  assert.ok(
    sessionCookie?.includes("Secure") &&
      sessionCookie.includes("SameSite=None") &&
      sessionCookie.includes("Partitioned"),
  );
  assert.equal(
    (await request(production, "/api/me", 200, { cookie: prod.cookie })).body
      .pilot_checkout,
    undefined,
  );
  await resetBag(production, prod.cookie);
  assert.equal((await bag(production, prod.cookie)).length, 1);
  assert.equal((await request(production, "/api/catalogue")).body.length, 1);
  await request(production, quotePath, 404, {
    cookie: prod.cookie,
    data: details,
  });
  assert.deepEqual(await ledger(), baseLedger);
  assert.deepEqual(await totals(), { orders: 3, audit: 3, stock: 17 });
  console.log(
    "Passed: existing sessions and scoped Bag, legacy/immutable ZiG history and replay, pending ZiG refusal without mutation, pre-switch and fresh USD confirmation, production cookie and pilot defaults, unchanged exact ledger.",
  );
} finally {
  await pool.end();
}
