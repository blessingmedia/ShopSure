import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createApp } from "../src/app.js";
import { synchronizeExchangeRate } from "../src/exchange-rates.js";
import { rbzHomeUrl, rbzUrl } from "../src/rbz-source.js";

export async function exerciseExchangeRates({
  request,
  config,
  pool,
  runtimePool,
  superadmin,
  admin,
  cookie,
  pickupDetails,
  variantId,
}) {
  const fixture = await readFile(
    new URL("./fixtures/rbz-2026-11-27.html", import.meta.url),
    "utf8",
  );
  let today = new Date("2026-11-27T10:00:00Z");
  const now = () => today;
  let html = fixture;
  let homeHtml;
  const requests = [];
  let beforeResponse;
  let primaryUnavailable = false;
  const fetcher = async (url) => {
    if (url !== rbzUrl && url !== rbzHomeUrl)
      return new Response(null, { status: 404 });
    requests.push(url);
    await beforeResponse?.();
    if (primaryUnavailable && url === rbzUrl) {
      return new Response(null, {
        status: 302,
        headers: { Location: "https://validate.perfdrive.com/" },
      });
    }
    const payload =
      url === rbzHomeUrl && homeHtml !== undefined ? homeHtml : html;
    if (payload === null) throw new Error("Source unreachable");
    return new Response(payload, { headers: { "Content-Type": "text/html" } });
  };
  const logs = [];
  const app = createApp({
    config: { ...config, EXCHANGE_RATES_ENABLED: "true" },
    pool: runtimePool,
    exchangeNow: now,
    exchangeFetcher: fetcher,
    log: (line) => logs.push(JSON.parse(line)),
    fetcher: () => assert.fail("Pilot should never reach Paynow"),
  });
  const api = (path, options) => request(path, { ...options, targetApp: app });
  const publicPath = "/api/exchange-rate";
  const path = "/api/admin/exchange-rates";
  const control = (
    suffix = "",
    body,
    session = superadmin,
    origin = config.STAFF_CONTROL_ORIGIN,
  ) =>
    api(path + suffix, {
      method: body === undefined ? "GET" : "POST",
      cookie: session,
      origin,
      body,
    });
  const payload = async (response, status = 200) => {
    const body = await response.json();
    assert.equal(response.status, status, JSON.stringify(body));
    return body;
  };
  const active = async () => payload(await api(publicPath));
  const settings = async () => payload(await control());
  const elapse = async () =>
    pool.query(
      "update shopsure.exchange_rate_settings set last_attempt_at=clock_timestamp()-interval '61 minutes'",
    );
  const sync = () =>
    synchronizeExchangeRate(runtimePool, {
      fetcher,
      now,
      log: (line) => logs.push(JSON.parse(line)),
    });
  const policy = (revision) => ({
    expectedRevision: revision,
    mode: "automatic",
    premiumPercent: "51.63",
    freshnessDays: 1,
    anomalyPercent: "20",
  });
  const source = (day, bid, ask, mid) =>
    fixture
      .replace(">27</span>", ">" + day + "</span>")
      .replace("25.7211", bid)
      .replace("27.0401", ask)
      .replace("26.3806", mid);

  assert.equal((await active()).availability, "unavailable");
  assert.equal((await control("", policy("0"), admin)).status, 403);
  assert.equal((await control("", policy("0"), cookie)).status, 403);
  assert.equal(
    (await control("", undefined, superadmin, config.STAFF_OPERATOR_ORIGIN))
      .status,
    403,
  );
  assert.equal(
    (await control("", { ...policy("0"), effectiveRate: "40" })).status,
    400,
  );
  assert.equal(await sync(), true);
  let state = await settings();
  const first = state.rate.rateVersion;
  assert.equal(state.rate.effectiveRate, "40.00090378");
  assert.equal(state.rate.sourceFresh, true);
  assert.equal(state.rate.paymentAvailable, false);
  assert.equal(state.settings.publication_date, "2026-11-27");
  assert.equal(state.history.length, 1);
  assert.ok(state.settings.last_attempt_at && state.settings.last_success_at);
  assert.equal((await control("/refresh", {})).status, 429);
  assert.deepEqual(requests, [rbzUrl]);
  await elapse();
  await payload(await control("/refresh", {}));
  assert.equal((await settings()).history.length, 1);

  // Pause the source response while a superadmin activates manual mode.
  await elapse();
  today = new Date("2026-11-30T10:00:00Z");
  html = source("30", "29", "31", "30");
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  beforeResponse = () => {
    started.resolve();
    return release.promise;
  };
  primaryUnavailable = true;
  const refreshing = sync();
  await started.promise;
  try {
    assert.equal(await sync(), false);
    const manual = {
      ...policy(state.settings.revision),
      mode: "manual",
      manualRate: "41.25",
      overrideReason: "Isolated fixture approval",
    };
    const preview = await payload(await control("/preview", manual));
    assert.equal(preview.effectiveRate, "41.25000000");
    state = await payload(await control("", manual));
    assert.equal(state.rate.effectiveRate, preview.effectiveRate);
    assert.equal((await control("", manual)).status, 409);
  } finally {
    release.resolve();
  }
  await refreshing;
  primaryUnavailable = false;
  beforeResponse = undefined;
  state = await settings();
  assert.equal(state.settings.rbz_mid, "30.0000");
  assert.equal(state.settings.source_url, rbzHomeUrl);
  assert.equal(state.rate.effectiveRate, "41.25000000");
  assert.equal(state.history.length, 2);
  const automatic = policy(state.settings.revision);
  assert.equal(
    (await payload(await control("/preview", automatic))).effectiveRate,
    "45.48900000",
  );
  state = await payload(await control("", automatic));
  assert.equal(state.rate.effectiveRate, "45.48900000");

  await pool.query(
    "update shopsure.products set active=true where id=(select product_id from shopsure.variants where id=$1)",
    [variantId],
  );
  await pool.query("update shopsure.variants set stock=10 where id=$1", [
    variantId,
  ]);
  await payload(
    await api("/api/cart", {
      method: "PUT",
      cookie,
      body: { variantId, quantity: 3 },
    }),
  );
  const pilot = (kind, body) =>
    api("/api/checkout/pilot/" + kind, { method: "POST", cookie, body });
  const usd = await payload(await pilot("quote", pickupDetails));
  const newQuote = () =>
    pilot("quote", { currency: "ZWG", details: pickupDetails });
  const firstQuote = await payload(await newQuote());
  assert.equal(usd.currency, "USD");
  assert.equal(firstQuote.canonical_usd.total_minor, usd.total_minor);
  assert.equal(
    firstQuote.items[0].line_minor,
    firstQuote.items[0].unit_minor * 3,
  );
  assert.equal(
    firstQuote.total_minor,
    firstQuote.subtotal_minor + firstQuote.shipping_minor,
  );
  assert.equal(
    (await runtimePool.query("select id from shopsure.pilot_zwg_quotes"))
      .rowCount,
    0,
  );
  const stored = await pool.query(
    "select snapshot, rate_version from shopsure.pilot_zwg_quotes where id=$1",
    [firstQuote.quote_id],
  );
  assert.equal(stored.rows[0].snapshot.total_minor, firstQuote.total_minor);
  assert.equal(stored.rows[0].rate_version, firstQuote.rate_version);
  const confirm = ({ quote_id, quote_signature, expires_at }) => ({
    details: pickupDetails,
    quote_id,
    quote_signature,
    expires_at,
    idempotency_key: randomUUID(),
  });
  assert.equal(
    (
      await payload(
        await pilot("confirm", { ...confirm(firstQuote), expires_at: 1 }),
        409,
      )
    ).code,
    "pilot_quote_expired",
  );

  const nextPolicy = {
    ...policy(state.settings.revision),
    premiumPercent: "40",
  };
  state = await payload(await control("", nextPolicy));
  assert.equal(state.rate.effectiveRate, "42.00000000");
  assert.equal(
    (await payload(await pilot("confirm", confirm(firstQuote)), 409)).code,
    "pilot_quote_changed",
  );
  const changedQuote = await payload(await newQuote());
  const accepted = confirm(changedQuote);
  const order = await payload(await pilot("confirm", accepted), 201);
  assert.equal(order.rate_version, changedQuote.rate_version);
  assert.equal(order.total_minor, changedQuote.total_minor);
  assert.equal(order.currency, "ZWG");
  assert.equal(
    (
      await api("/api/checkout", {
        method: "POST",
        cookie,
        body: { key: randomUUID() },
      })
    ).status,
    503,
  );

  today = new Date("2026-12-01T12:00:00Z");
  html = source("30", "23", "24", "23.5")
    .replace("-11-2026", "-12-2026")
    .replace(">30</span>", ">01</span>");
  await elapse();
  const beforeFallback = requests.length;
  primaryUnavailable = true;
  await sync();
  assert.deepEqual(requests.slice(beforeFallback), [rbzUrl, rbzHomeUrl]);
  state = await settings();
  assert.equal(state.settings.sync_status, "review");
  assert.equal(state.settings.pending_source_url, rbzHomeUrl);
  assert.equal(state.rate.rateVersion, order.rate_version);
  assert.equal(state.settings.pending_mid, "23.5000");
  const pendingRevision = state.settings.revision;
  primaryUnavailable = false;
  await elapse();
  await sync();
  state = await settings();
  assert.equal(state.settings.revision, pendingRevision);
  assert.equal(state.settings.pending_source_url, rbzHomeUrl);
  assert.equal(
    (await control("/review", { expectedRevision: "0" })).status,
    409,
  );
  const beforeStaleReview = state;
  today = new Date("2026-12-04T12:00:00Z");
  assert.equal(
    (
      await payload(
        await control("/review", { expectedRevision: pendingRevision }),
        409,
      )
    ).code,
    "exchange_publication_stale",
  );
  const afterStaleReview = await settings();
  assert.equal(afterStaleReview.settings.revision, pendingRevision);
  assert.equal(
    afterStaleReview.settings.pending_date,
    beforeStaleReview.settings.pending_date,
  );
  assert.equal(
    afterStaleReview.rate.rateVersion,
    beforeStaleReview.rate.rateVersion,
  );
  assert.deepEqual(afterStaleReview.history, beforeStaleReview.history);
  today = new Date("2026-12-01T12:00:00Z");
  state = await payload(
    await control("/review", { expectedRevision: state.settings.revision }),
  );
  assert.equal(state.rate.effectiveRate, "32.90000000");
  assert.notEqual(state.rate.rateVersion, first);
  assert.equal(state.settings.source_url, rbzHomeUrl);
  assert.equal(state.settings.pending_source_url, null);
  assert.equal(state.history[0].source_url, rbzHomeUrl);
  const acceptedVersion = state.rate.rateVersion;
  await elapse();
  await sync();
  state = await settings();
  assert.equal(state.rate.rateVersion, acceptedVersion);
  assert.equal(state.settings.source_url, rbzHomeUrl);

  // Pre-migration pending reviews came from the original daily HTML source.
  await pool.query(
    "update shopsure.exchange_rate_settings set pending_mid=24, pending_date=publication_date",
  );
  state = await payload(
    await control("/review", { expectedRevision: state.settings.revision }),
  );
  assert.equal(state.settings.source_url, rbzUrl);
  assert.equal(state.history[0].source_url, rbzUrl);

  await elapse();
  html = fixture;
  await sync();
  assert.equal(
    (await settings()).settings.sync_error,
    "publication_regression",
  );
  const lastSuccess = (await settings()).settings.last_success_at;
  await elapse();
  today = new Date("2026-12-04T10:00:00Z");
  html = null;
  const beforeOutage = requests.length;
  await sync();
  assert.deepEqual(requests.slice(beforeOutage), [rbzUrl, rbzHomeUrl, rbzUrl]);
  state = await settings();
  assert.equal(state.rate.availability, "stale");
  assert.equal(state.settings.last_success_at, lastSuccess);
  assert.equal(state.settings.publication_date, "2026-12-01");
  assert.ok(
    logs.some(({ outcome }) => outcome === "source_fetch_or_validation_failed"),
  );
  const health = await payload(
    await api("/api/admin/system-health", { cookie: superadmin }),
  );
  assert.equal(health.exchangeRates.availability, "stale");
  assert.equal(health.exchangeRates.sync_status, "error");
  assert.deepEqual(await payload(await pilot("confirm", accepted)), order);
  const immutable = await payload(
    await api("/api/orders/" + order.id, { cookie }),
  );
  assert.equal(immutable.total_minor, order.total_minor);
  assert.equal(immutable.rate_version, order.rate_version);
  await payload(
    await api("/api/cart", {
      method: "PUT",
      cookie,
      body: { variantId, quantity: 1 },
    }),
  );
  assert.equal(
    (await payload(await newQuote(), 409)).code,
    "pilot_zwg_unavailable",
  );
  assert.equal(
    (await payload(await pilot("quote", pickupDetails))).currency,
    "USD",
  );
  const records = await pool.query(
    "select action, actor_id from shopsure.audit where action like 'exchange_%' order by id",
  );
  assert.ok(
    records.rows.some(
      ({ action, actor_id }) => action === "exchange_mode_manual" && actor_id,
    ),
  );
  assert.ok(
    records.rows.some(
      ({ action, actor_id }) =>
        action === "exchange_publication_approved" && actor_id,
    ),
  );
  assert.equal(
    records.rows.filter(({ action }) => action === "exchange_rate_activated")
      .length,
    state.history.length,
  );
  const december = (day, mid = "24") =>
    source(day, "23.5", "24.5", mid).replace("-11-2026", "-12-2026");
  today = new Date("2026-12-07T12:00:00Z");
  html = fixture;
  homeHtml = december("07");
  await elapse();
  const beforeRegression = requests.length;
  await sync();
  assert.deepEqual(requests.slice(beforeRegression), [rbzUrl, rbzHomeUrl]);
  state = await settings();
  assert.equal(state.settings.publication_date, "2026-12-07");
  assert.equal(state.settings.source_url, rbzHomeUrl);

  today = new Date("2026-12-08T12:00:00Z");
  html = december("07");
  homeHtml = december("08");
  await elapse();
  const beforeRepeat = requests.length;
  state = await payload(await control("/refresh", {}));
  assert.deepEqual(requests.slice(beforeRepeat), [rbzUrl, rbzHomeUrl]);
  assert.equal(state.settings.publication_date, "2026-12-08");

  today = new Date("2026-12-10T12:00:00Z");
  html = december("09");
  homeHtml = december("10");
  await elapse();
  const beforeNewPriorDay = requests.length;
  await sync();
  assert.deepEqual(requests.slice(beforeNewPriorDay), [rbzUrl, rbzHomeUrl]);
  state = await settings();
  assert.equal(state.settings.publication_date, "2026-12-10");

  today = new Date("2026-12-15T12:00:00Z");
  html = december("11");
  homeHtml = december("15");
  await elapse();
  const beforeStale = requests.length;
  await sync();
  assert.deepEqual(requests.slice(beforeStale), [rbzUrl, rbzHomeUrl]);
  state = await settings();
  assert.equal(state.settings.publication_date, "2026-12-15");
  assert.equal(state.rate.sourceFresh, true);
  const currentVersion = state.rate.rateVersion;

  html = december("15");
  homeHtml = december("15", "24.1");
  await elapse();
  const beforeCurrent = requests.length;
  await sync();
  assert.deepEqual(requests.slice(beforeCurrent), [rbzUrl]);
  state = await settings();
  assert.equal(state.rate.rateVersion, currentVersion);

  today = new Date("2026-12-16T12:00:00Z");
  await elapse();
  const beforeConflict = requests.length;
  await sync();
  assert.deepEqual(requests.slice(beforeConflict), [rbzUrl, rbzHomeUrl]);
  state = await settings();
  assert.equal(state.rate.rateVersion, currentVersion);
  assert.equal(state.settings.pending_mid, null);

  // An unavailable homepage leaves today's attempt free to use the eligible primary.
  homeHtml = null;
  await elapse();
  const beforeFallbackOutage = requests.length;
  await sync();
  assert.deepEqual(requests.slice(beforeFallbackOutage), [
    rbzUrl,
    rbzHomeUrl,
    rbzUrl,
  ]);
  state = await settings();
  assert.equal(state.rate.rateVersion, currentVersion);
  assert.equal(state.settings.sync_status, "ok");

  today = new Date("2026-12-18T12:00:00Z");
  await elapse();
  await sync();
  state = await settings();
  assert.equal(state.rate.rateVersion, currentVersion);
  assert.equal(state.rate.availability, "stale");
  assert.equal(
    (await payload(await pilot("quote", pickupDetails))).currency,
    "USD",
  );
}
