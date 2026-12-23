import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const workspaces = {
  operations: {
    title: "ShopSure Operations",
    overview: "Operations overview",
    description: "Sign in to coordinate orders, pickups and fulfilment.",
    role: "pickup_operator",
  },
  control: {
    title: "ShopSure Control",
    overview: "Platform overview",
    description: "Sign in to manage the marketplace, partners and performance.",
    role: "superadmin",
  },
};

async function mockTurnstile(page, state) {
  await page.route(
    "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
    (route) => {
      if (state.scriptOffline) return route.abort("internetdisconnected");
      return route.fulfill({
        contentType: "text/javascript",
        body: `
          window.verification = { executions: 0, renders: 0, resets: 0 };
          window.turnstile = {
            render(host, options) {
              window.verification.renders++;
              window.verification.size = options.size;
              window.verification.appearance = options.appearance;
              window.verification.execution = options.execution;
              window.verification.theme = options.theme;
              window.verification.options = options;
              return "staff-widget";
            },
            execute(host) {
              const { options } = window.verification;
              window.verification.executions++;
              if (!${Boolean(state.interactive)}) {
                options.callback("fixture-response-" + window.verification.executions);
                return;
              }
              options["before-interactive-callback"]();
              const button = document.createElement("button");
              button.type = "button";
              button.textContent = "Complete verification";
              button.onclick = () => options["expired-callback"]();
              host.replaceChildren(button);
            },
            reset() {
              window.verification.resets++;
              document.querySelector(".workspace-login-verification")?.replaceChildren();
            },
            remove() {},
          };
        `,
      });
    },
  );
}

async function mockApi(page, state) {
  await mockTurnstile(page, state);
  const getAccount = (origin) =>
    state.sessions ? state.sessions.get(origin) : state.account;
  const setAccount = (origin, role) => {
    if (state.sessions) state.sessions.set(origin, role);
    else state.account = role;
  };
  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      const headers = {
        "access-control-allow-origin": request.headers().origin,
        "access-control-allow-credentials": "true",
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers":
          "content-type, x-shopsure-request, x-captcha-response",
      };
      if (request.method() === "OPTIONS")
        return route.fulfill({ status: 204, headers });

      const reply = (status, json) => route.fulfill({ status, headers, json });
      if (path === "/api/me") {
        await state.sessionHold;
        if (state.offline) return route.abort("internetdisconnected");
        if (state.forbidden) return reply(403, { error: "access_denied" });
        const account = getAccount(request.headers().origin);
        return account
          ? reply(200, {
              role: account,
              ...(state.isolatedFixtures !== false && {
                isolated_staff_fixtures: true,
              }),
              ...(state.exchange && { exchange_rates: true }),
              ...(state.pilotRetailer && { pilot_retailer: true }),
              ...(state.retailerEvidence && { retailer_evidence: true }),
              ...(state.pilotFulfilment && { pilot_fulfilment: true }),
              ...(state.collectionRates && { pilot_collection_rates: true }),
              ...(state.pilotOrderSearch && { pilot_fulfilment_search: true }),
              ...(state.pilotListings && { pilot_catalogue: true }),
              ...(state.staffInvitations && { staff_invitations: true }),
              ...(state.operationsInvitations && {
                operations_staff_invitations: true,
              }),
            })
          : reply(401, { error: "unauthenticated" });
      }
      if (path === "/api/auth/staff/email-recovery") {
        return state.recovery ? reply(200, { enabled: true }) : reply(404, {});
      }
      if (
        path.startsWith("/api/auth/staff/email-recovery/") &&
        state.recovery
      ) {
        const body = request.postDataJSON();
        state.recovery.push({ path, origin: request.headers().origin, body });
        if (path.endsWith("/confirm") && body.code !== "032519")
          return reply(403, { error: "email_code_invalid" });
        return reply(200, { ok: true });
      }
      if (path === "/api/auth/staff/sign-in/email") {
        state.calls.push({
          ...request.postDataJSON(),
          captcha: request.headers()["x-captcha-response"],
        });
        await state.hold;
        if (state.loginOffline) return route.abort("internetdisconnected");
        if (state.invalid)
          return reply(401, { message: "Incorrect account details" });
        setAccount(request.headers().origin, state.role);
        return reply(200, {});
      }
      if (path === "/api/auth/staff/handoff") {
        const account = getAccount(request.headers().origin);
        const { state: nonce } = request.postDataJSON();
        state.transfer = { nonce, account };
        return account
          ? reply(200, { code: "one-time-code-fixture" })
          : reply(401, {});
      }
      if (path === "/api/auth/staff/handoff/redeem") {
        const body = request.postDataJSON();
        if (
          body.state !== state.transfer?.nonce ||
          body.code !== "one-time-code-fixture"
        )
          return reply(400, {});
        setAccount(request.headers().origin, state.transfer.account);
        state.transfer = null;
        return reply(200, { ok: true });
      }
      if (path === "/api/auth/sign-out") {
        setAccount(request.headers().origin, null);
        return reply(200, {});
      }
      if (path === "/api/staff/account") {
        if (state.accountOffline) return reply(503, {});
        if (request.method() === "POST") {
          state.profile.name = request.postDataJSON().name;
          return reply(200, { name: state.profile.name });
        }
        return reply(200, state.profile);
      }
      if (path === "/api/staff/account/sign-out-others") {
        state.revocations = (state.revocations ?? 0) + 1;
        return reply(200, { ok: true });
      }
      if (path.startsWith("/api/admin/exchange-rates") && state.exchange) {
        const exchange = state.exchange;
        if (request.method() === "GET")
          return state.exchangeUnavailable
            ? reply(503, {})
            : reply(200, exchange);
        const input = request.postDataJSON();
        if (path.endsWith("/refresh")) return reply(200, exchange);
        if (input.expectedRevision !== exchange.settings.revision)
          return reply(409, { code: "exchange_revision_changed" });
        const effectiveRate =
          input.mode === "manual"
            ? input.manualRate + ".00000000"
            : "40.00090378";
        if (path.endsWith("/preview"))
          return reply(200, {
            effectiveRate,
            exampleZwgMinor: Math.round(Number(effectiveRate) * 100),
          });
        state.exchangeWrites = (state.exchangeWrites ?? 0) + 1;
        exchange.settings.mode = input.mode;
        exchange.settings.revision = String(
          Number(exchange.settings.revision) + 1,
        );
        exchange.settings.manual_rate = input.manualRate;
        exchange.settings.override_reason = input.overrideReason;
        exchange.rate.effectiveRate = effectiveRate;
        if (state.loseExchangeResponse)
          return route.abort("internetdisconnected");
        return reply(200, exchange);
      }
      if (path === "/api/orders") return reply(200, state.orders ?? []);
      if (path === "/api/admin/pilot-products" && state.pilotListings)
        return reply(200, state.pilotListings);
      if (
        path === "/api/admin/pilot-products/fixture-listing/moderation" &&
        state.pilotListings
      ) {
        const { blocked, expected_active } = request.postDataJSON();
        const row = state.pilotListings[0];
        if (row.active !== expected_active)
          return reply(409, { code: "pilot_product_changed" });
        Object.assign(row, { blocked, active: false });
        return reply(200, row);
      }
      if (path === "/api/pilot/centres" && state.centres) {
        if (request.method() === "GET")
          return reply(200, { centres: state.centres });
        const { key, name } = request.postDataJSON();
        const centre = { id: key, name, active: true };
        state.centres.push(centre);
        return reply(201, centre);
      }
      if (
        path === "/api/admin/pilot-collection-rates" &&
        state.collectionRates
      ) {
        const settings = state.collectionRates;
        if (request.method() === "GET") return reply(200, settings);
        const input = request.postDataJSON();
        if (input.expected_revision !== settings.tariff.revision)
          return reply(409, { code: "collection_rates_changed" });
        settings.writes.push(input);
        const revision = `revision-${settings.writes.length}`;
        settings.tariff.revision = revision;
        if (input.type === "destination") {
          const centre = settings.centres.find(
            ({ id }) => id === input.centre_id,
          );
          Object.assign(centre, {
            city: input.city,
            fixed_minor: input.fixed_minor,
          });
        }
        return reply(200, { revision });
      }
      if (
        path.startsWith("/api/admin/pilot-collection-rates/") &&
        state.collectionRates
      ) {
        const centreId = path.split("/").at(-1);
        const { writes, centres } = state.collectionRates;
        return reply(200, {
          routes: writes
            .filter(
              ({ type, centre_id }) =>
                type === "route" && centre_id === centreId,
            )
            .map(({ origin_id, distance_m }) => ({
              origin_id,
              distance_m,
              origin_name: centres.find(({ id }) => id === origin_id).name,
            })),
        });
      }
      if (path.startsWith("/api/pilot/centres/") && state.centres) {
        const centre = state.centres.find(
          ({ id }) => id === path.split("/").at(-1),
        );
        const { name, active } = request.postDataJSON();
        if (centre.id === "assigned-centre" && !active)
          return reply(409, { code: "pickup_site_in_use" });
        Object.assign(centre, { name, active });
        return reply(200, centre);
      }
      if (path === "/api/pilot/fulfilment" && state.pilotFulfilment) {
        const query = Object.fromEntries(url.searchParams);
        state.fulfilmentQueries?.push(query);
        return reply(200, {
          couriers: [{ id: "fixture-courier", name: "Fixture courier" }],
          ...(query.paged === "1"
            ? state.pilotOrderSearch(query)
            : { orders: [state.pilotOrder] }),
        });
      }
      if (
        path === "/api/pilot/fulfilment/fixture-order" &&
        state.pilotFulfilment
      ) {
        const body = request.postDataJSON();
        state.pilotActions.push(body);
        if (body.action === "release" && body.code !== "AB0123456789CDEF")
          return reply(409, { error: "invalid_pickup_code" });
        state.pilotOrder.status = {
          pack: "pilot_packed",
          assign: "pilot_assigned",
          receive: "pilot_ready_for_pickup",
          release: "pilot_released",
        }[body.action];
        return reply(200, state.pilotOrder);
      }
      if (path === "/api/admin/retailer-applications") {
        const filter = url.searchParams.get("status");
        const rows =
          (filter
            ? state.accessRows?.filter(({ status }) => status === filter)
            : state.applications) ?? [];
        if (url.searchParams.get("paged") !== "1") return reply(200, rows);
        const start =
          url.searchParams.get("after") === "fixture-page-two" ? 10 : 0;
        return reply(200, {
          items: rows.slice(start, start + 10),
          next_cursor: rows.length > start + 10 ? "fixture-page-two" : null,
        });
      }
      if (path === "/api/admin/retailer-applications/retention") {
        if (request.method() === "POST") {
          const next = request.postDataJSON();
          state.retentionUpdate = next;
          state.retention = { days: next.days, revision: "policy-next" };
        }
        return reply(200, state.retention);
      }
      if (path === "/api/admin/retailer-applications/fixture-access/access") {
        const body = request.postDataJSON();
        state.accessActions.push(body);
        const row = state.accessRows[0];
        Object.assign(row, {
          status: body.action === "suspend" ? "suspended" : "approved",
          reason: body.reason,
          revision:
            body.action === "suspend"
              ? "suspended-revision"
              : "reinstated-revision",
        });
        return reply(200, row);
      }
      if (
        path ===
        "/api/admin/retailer-applications/fixture-application/business-operating"
      ) {
        return route.fulfill({
          status: 200,
          headers,
          contentType: "application/pdf",
          body: "%PDF-1.7\n%%EOF\n",
        });
      }
      if (
        path ===
          "/api/admin/retailer-applications/fixture-application/document" ||
        path ===
          "/api/admin/retailer-applications/fixture-application/business-registration"
      ) {
        state.documentReads = (state.documentReads ?? 0) + 1;
        if (state.documentReads === 1) return reply(503, {});
        return route.fulfill({
          status: 200,
          headers,
          contentType: "image/webp",
          path: fileURLToPath(
            new URL(
              "../../src/live/assets/workspace-logo-compact.webp",
              import.meta.url,
            ),
          ),
        });
      }
      if (
        path === "/api/admin/retailer-applications/fixture-application/decision"
      ) {
        state.decision = request.postDataJSON();
        state.applications = [];
        return reply(200, { status: state.decision.status });
      }
      if (path === "/api/admin/audit") {
        const filters = Object.fromEntries(url.searchParams);
        (state.auditReads ??= []).push(filters);
        return reply(
          200,
          (state.events ?? [])
            .filter(
              (event) =>
                (!filters.action || event.action === filters.action) &&
                (!filters.subject || event.subject_id === filters.subject) &&
                (!filters.actor || event.actor_id === filters.actor) &&
                (!filters.before || BigInt(event.id) < BigInt(filters.before)),
            )
            .slice(0, Number(filters.limit ?? 100)),
        );
      }
      if (path === "/api/admin/retailers")
        return reply(200, [
          {
            id: "fixture-retailer",
            display_name: state.retailerName ?? "Sample | Fixture retailer",
            pickup_site: "Fixture centre",
            name_editable: true,
            ...(state.commissionOrders && {
              commission_revision: "fixture-policy",
              commission_override_bps: null,
            }),
          },
        ]);
      if (path === "/api/admin/retailers/fixture-retailer/commission/orders") {
        const next = url.searchParams.has("before");
        return reply(
          200,
          next ? state.commissionOrders[1] : state.commissionOrders[0],
        );
      }
      if (path === "/api/admin/retailers/fixture-retailer/name") {
        state.rename = request.postDataJSON();
        state.retailerName = `Sample | ${state.rename.name}`;
        return reply(200, {
          id: "fixture-retailer",
          display_name: state.retailerName,
        });
      }
      if (path === "/api/admin/pickup-sites") {
        if (state.pickupSitesFail) {
          state.pickupSitesFail = false;
          return reply(503, {});
        }
        return reply(200, [{ id: "fixture-centre", name: "Fixture centre" }]);
      }
      if (path === "/api/admin/demo-orders") {
        state.demoReads = (state.demoReads ?? 0) + 1;
        return reply(
          200,
          state.demoOrders ?? [
            {
              id: "fixture-order",
              stage: state.demoStage ?? "queued",
              product_name: "Sample tee",
              retailer: "Sample retailer",
              pickup_site: "Sample centre",
              quantity: 1,
              size: "M",
            },
          ],
        );
      }
      if (path === "/api/admin/demo-orders/fixture-order/stage") {
        state.demoAction = request.postDataJSON().action;
        state.demoStage =
          state.demoAction === "pack" ? "packed" : "ready_for_pickup";
        return reply(200, { id: "fixture-order", stage: state.demoStage });
      }
      if (path === "/api/admin/demo-pickup-operator") {
        state.provisioned = Object.keys(request.postDataJSON()).join(",");
        return reply(201, { role: "pickup_operator" });
      }
      if (path === "/api/pickup/demo-orders")
        return reply(200, [
          {
            id: "fixture-order",
            stage: state.pickupStage ?? "ready_for_pickup",
            product_name: "Sample tee",
            retailer: "Sample retailer",
            pickup_site: "Sample centre",
            quantity: 1,
            size: "M",
          },
        ]);
      if (path === "/api/pickup/demo-orders/fixture-order/collect") {
        state.collection = request.postDataJSON().code;
        state.pickupStage = "collected";
        return reply(200, { id: "fixture-order", stage: "collected" });
      }
      if (path === "/api/admin/demo-orders/fixture-order/collection-code")
        return reply(200, { code: `2000000000.${"A".repeat(32)}` });
      if (path === "/api/admin/overview")
        return reply(200, {
          refreshedAt: "2026-11-23T08:00:00Z",
          retailers: 4,
          pickupCentres: 3,
          products: 24,
          publishedProducts: 0,
          variants: 72,
          outOfStockVariants: 2,
          realOrders: 0,
          auditEvents: 3,
          demoOrders: {
            total: 12,
            queued: 4,
            packed: 4,
            readyForPickup: 3,
            collected: 1,
          },
        });
      if (path === "/api/admin/system-health") {
        state.healthReads = (state.healthReads ?? 0) + 1;
        if (state.healthFailure === "api") return reply(503, {});
        const databaseDown = state.healthFailure === "database";
        return reply(200, {
          checkedAt: "2026-11-23T08:00:00Z",
          ready: !databaseDown,
          revision: null,
          uploadsAvailable: true,
          pool: { total: 3, idle: 2, waiting: 0 },
          processMemoryRss: 104857600,
          search: {
            queries: 12,
            hits: 16,
            joined: 3,
            rejected: 2,
            timeouts: 0,
            active: 0,
            catalogueActive: 1,
            catalogueRejected: 1,
            recentDatabaseReads: 12,
            p50Ms: 6,
            p95Ms: 25,
            p99Ms: 28,
          },
          database: databaseDown
            ? null
            : {
                version: "18.7",
                latencyMs: 7,
                bytes: "8388608",
                migration: "007_demo_collections.sql",
                outOfStockVariants: 2,
                olderOpenDemoOrders: 1,
              },
          requests: {
            since: "2026-11-23T07:00:00Z",
            total: 80,
            clientErrors: 2,
            serverErrors: 0,
            slow: 0,
          },
        });
      }
      if (path === "/api/admin/sample-catalogue")
        return reply(200, [
          {
            id: "fixture-product",
            name: state.catalogueName ?? "Sample tee",
            retailer: "Sample retailer",
            base_minor: state.baseMinor ?? 1000,
            markup_minor: 200,
            variants: [
              {
                id: "fixture-variant",
                size: "M",
                stock: state.stock ?? 2,
                stockVersion: state.stockVersion ?? "1",
              },
            ],
          },
        ]);
      if (path === "/api/admin/sample-catalogue/fixture-product/name") {
        state.nameRequests = (state.nameRequests ?? 0) + 1;
        await state.nameHold;
        if (state.nameRateLimited)
          return route.fulfill({
            status: 429,
            headers: {
              ...headers,
              "retry-after": "2",
              "access-control-expose-headers": "Retry-After",
            },
            json: { error: "rate_limited" },
          });
        if (state.nameInvalid)
          return reply(400, {
            error: "invalid_input",
            fieldErrors: { name: "Use a different name." },
          });
        if (state.nameConflict) {
          state.catalogueName = "Sample | Changed elsewhere";
          return reply(409, { code: "sample_product_name_changed" });
        }
        state.catalogueName = `Sample | ${request.postDataJSON().name}`;
        if (state.nameOffline) return route.abort("internetdisconnected");
        return reply(200, { id: "fixture-product", name: state.catalogueName });
      }
      if (
        path ===
        "/api/admin/sample-catalogue/fixture-product/variants/fixture-variant/stock"
      ) {
        state.stockEdit = request.postDataJSON();
        state.stock = state.stockEdit.stock;
        state.stockVersion = "2";
        return reply(200, {
          id: "fixture-variant",
          stock: state.stock,
          stockVersion: state.stockVersion,
        });
      }
      if (path === "/api/admin/sample-catalogue/fixture-product/base-price") {
        state.priceRequests = (state.priceRequests ?? 0) + 1;
        state.priceEdit = request.postDataJSON();
        if (state.priceConflict) {
          state.baseMinor = 1100;
          return reply(409, { code: "sample_product_price_changed" });
        }
        if (state.priceHold) await state.priceHold;
        state.baseMinor = state.priceEdit.baseMinor;
        if (state.priceOffline) return route.abort("failed");
        return reply(200, {
          id: "fixture-product",
          base_minor: state.baseMinor,
        });
      }
      if (path === "/api/admin/staff-access")
        return reply(200, {
          assignments: state.staffRevoked
            ? []
            : [
                {
                  id: "fixture-staff",
                  name: "Fixture staff",
                  role: "pickup_operator",
                  scopeName: "First centre",
                  scopeId: "first",
                  version: "1",
                  ...state.staffAssignment,
                },
              ],
          centres: [
            { id: "first", name: "First centre" },
            { id: "second", name: "Second centre" },
          ],
          retailers: [],
        });
      if (path === "/api/admin/staff-access/fixture-staff") {
        const input = request.postDataJSON();
        state.staffChange = input;
        if (input.role === "revoke") {
          if (state.staffRevokeError)
            return reply(409, { code: state.staffRevokeError });
          state.staffRevoked = true;
          return reply(200, { id: "fixture-staff", revoked: true });
        }
        return reply(200, {
          id: "fixture-staff",
          role: input.role,
          scopeId: input.scopeId,
          version: "2",
        });
      }
      if (
        path === "/api/admin/staff-invitations" &&
        request.method() === "POST" &&
        state.issuedInvitation
      ) {
        state.invitationIssues.push(request.postDataJSON());
        return reply(201, state.issuedInvitation);
      }
      if (
        path === "/api/staff/invitations" &&
        request.method() === "GET" &&
        state.invitationRedemptions
      )
        return state.invitationsUnavailable
          ? reply(404, { code: "not_found" })
          : reply(200, { enabled: true });
      if (
        path === "/api/staff/invitations/redeem" &&
        request.method() === "POST" &&
        state.invitationRedemptions
      ) {
        state.invitationRedemptions.push(request.postDataJSON());
        return reply(200, { ok: true });
      }
      if (path === "/api/admin/access-summary")
        return reply(200, [{ id: "superadmin", assignments: 3 }]);
      if (path.endsWith("/fulfillment")) {
        state.fulfillment = request.postDataJSON();
        return reply(200, {});
      }
      return reply(200, []);
    },
  );
}

test("restores a slow authenticated deep link and navigates without mounting sign-in", async ({
  page,
}, info) => {
  const control = info.project.name === "control";
  const variant = workspaces[info.project.name];
  let release;
  const sessionHold = new Promise((resolve) => {
    release = resolve;
  });
  await mockApi(page, { account: variant.role, sessionHold });
  await page.addInitScript(() => {
    window.loginMounted = false;
    new MutationObserver(() => {
      if (document.querySelector(".workspace-login"))
        window.loginMounted = true;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(control ? "/audit" : "/orders");
  await expect(page.getByText("Opening workspace…")).toBeVisible();
  await expect(page.locator(".workspace-login")).toHaveCount(0);
  release();
  const nav = page.getByRole("navigation", { name: "Workspace navigation" });
  await expect(nav).toBeVisible();
  await page.evaluate(() => {
    window.workspaceDocument = "original";
  });
  await nav
    .getByRole("link", {
      name: control ? "Platform Overview" : "Overview",
      exact: true,
    })
    .click();
  await page
    .getByRole("link", {
      name: control ? "System health" : "Review orders",
      exact: true,
    })
    .last()
    .click();
  await expect(page).toHaveURL(control ? /\/health$/ : /\/orders$/);
  if (control) {
    await expect(page.getByText("007_demo_collections.sql")).toBeVisible();
    await expect(page.getByText("7 ms", { exact: true })).toBeVisible();
    const metric = (label) =>
      page.locator("dt").filter({ hasText: label }).locator("..").locator("dd");
    await expect(metric("Host disk pressure")).toHaveText("Not instrumented");
    await expect(metric("API revision")).toHaveText("Not instrumented");
    await expect(metric("API process memory")).toHaveText("100 MiB RSS");
    await expect(metric("Recent DB-read p95")).toHaveText("25 ms");
  }
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: variant.overview, level: 1 }),
  ).toBeVisible();
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
  });
  expect(
    await page.evaluate(() => ({
      login: window.loginMounted,
      document: window.workspaceDocument,
    })),
  ).toEqual({ login: false, document: "original" });
});

test("Control previews exchange policy and reconciles a lost save response", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "control");
  const state = {
    account: "superadmin",
    exchangeUnavailable: true,
    profile: {
      name: "Control Staff",
      email: "control@example.test",
      session: {
        startedAt: "2026-11-19T08:00:00Z",
        expiresAt: "2026-11-26T08:00:00Z",
      },
    },
    exchange: {
      settings: {
        revision: "1",
        mode: "automatic",
        premium_percent: "51.63",
        freshness_days: 1,
        anomaly_percent: "20.00",
        rbz_mid: "26.3806",
        publication_date: "2026-11-27",
        sync_status: "ok",
        last_success_at: "2026-11-27T12:00:00Z",
      },
      rate: { effectiveRate: "40.00090378", availability: "available" },
      history: [
        {
          id: "fixture",
          effective_rate: "40.00090378",
          mode: "automatic",
          effective_at: "2026-11-27T12:00:00Z",
          publication_date: "2026-11-27",
        },
      ],
    },
  };
  await mockApi(page, state);
  await page.goto("/settings");
  const rates = page.getByRole("region", {
    name: "Exchange rates",
    exact: true,
  });
  await expect(rates.getByRole("alert")).toBeVisible();
  state.exchangeUnavailable = false;
  await rates.getByRole("button", { name: "Retry" }).click();
  await expect(rates.getByText("USD 1.00 = ZiG 40.00")).toBeVisible();
  const auto = rates.getByRole("switch", {
    name: "Set exchange rate automatically",
  });
  await expect(auto).toBeChecked();
  await auto.click();
  await rates.getByLabel("Manual ZiG per USD").fill("42");
  await rates.getByLabel("Override reason").fill("Isolated commercial review");
  await rates.getByRole("button", { name: "Save changes" }).click();
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation.getByText(/USD 1.00 = ZiG 42.00/)).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  expect(state.exchangeWrites).toBeUndefined();
  await rates.getByRole("button", { name: "Save changes" }).click();
  state.loseExchangeResponse = true;
  await confirmation.getByRole("button", { name: "Confirm changes" }).click();
  await expect(rates.getByRole("alert")).toContainText("outcome is unknown");
  await expect(
    rates.getByRole("button", { name: "Save changes" }),
  ).toBeDisabled();
  await rates.getByRole("button", { name: "Reload current values" }).click();
  await expect(rates.getByText("USD 1.00 = ZiG 42.00")).toBeVisible();
  await expect(auto).not.toBeChecked();
  expect(state.exchangeWrites).toBe(1);
  state.loseExchangeResponse = false;
  await auto.click();
  await rates.getByRole("button", { name: "Save changes" }).click();
  await expect(confirmation.getByText(/USD 1.00 = ZiG 40.00/)).toBeVisible();
  await confirmation.getByRole("button", { name: "Confirm changes" }).click();
  await expect(
    rates.getByText("Exchange-rate settings updated."),
  ).toBeVisible();

  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    rates.getByRole("heading", { name: "Exchange-rate history" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations.map(({ id }) => id)).toEqual([]);
  if (process.env.SHOPSURE_CAPTURE_DASHBOARD) {
    await rates
      .getByRole("heading", { name: "Exchange rates", exact: true })
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: ".local-demo/control-exchange-rates-mobile.png",
      animations: "disabled",
    });
  }
});

test("settings saves a profile, controls real session actions and keeps appearance after reload", async ({
  page,
}, info) => {
  const state = {
    account: workspaces[info.project.name].role,
    accountOffline: true,
    profile: {
      name: "Workspace Staff",
      email: "staff@example.test",
      session: {
        startedAt: "2026-11-19T08:00:00Z",
        expiresAt: "2026-11-26T08:00:00Z",
      },
    },
  };
  await mockApi(page, state);
  await page.goto("/settings");
  await expect(page.getByRole("alert")).toBeVisible();
  state.accountOffline = false;
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("staff@example.test")).toBeVisible();
  const name = page.getByLabel("Display name");
  await name.fill("Revised Staff Name");
  await page.getByRole("button", { name: "Save display name" }).click();
  await expect(page.getByText("Display name updated.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out other sessions" }).click();
  const prompt = page.getByRole("alertdialog");
  await prompt.getByRole("button", { name: "Cancel" }).click();
  expect(state.revocations).toBeUndefined();
  await page.getByRole("button", { name: "Sign out other sessions" }).click();
  await prompt.getByRole("button", { name: "Sign out other sessions" }).click();
  await expect(page.getByText("Other sessions signed out.")).toBeVisible();
  expect(state.revocations).toBe(1);
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await page.reload();
  await expect(name).toHaveValue("Revised Staff Name");
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(
    page.getByRole("button", { name: "Dark", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const settingsAudit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(settingsAudit.violations.map(({ id }) => id)).toEqual([]);
  if (process.env.SHOPSURE_CAPTURE_DASHBOARD)
    await page.screenshot({
      path: `.local-demo/${info.project.name}-polish-settings-dark.png`,
      animations: "disabled",
    });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  if (process.env.SHOPSURE_CAPTURE_DASHBOARD)
    await page.screenshot({
      path: `.local-demo/${info.project.name}-polish-settings-mobile.png`,
      animations: "disabled",
      fullPage: true,
    });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: "Sign out here" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back", level: 1 }),
  ).toBeVisible();
  await expect(page.getByLabel("Email", { exact: true })).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
  const loginAudit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(loginAudit.violations.map(({ id }) => id)).toEqual([]);
  if (process.env.SHOPSURE_CAPTURE_DASHBOARD)
    await page.screenshot({
      path: `.local-demo/${info.project.name}-polish-login-dark.png`,
      animations: "disabled",
    });
});

for (const theme of ["light", "dark"]) {
  test(`keeps the rail legible and empty orders centred in ${theme} mode`, async ({
    page,
  }, info) => {
    const variant = workspaces[info.project.name];
    await mockApi(page, { account: variant.role });
    await page.addInitScript(
      (value) => localStorage.setItem("shopsure-ui-theme", value),
      theme,
    );
    await page.setViewportSize({ width: 1366, height: 632 });
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Workspace navigation" });
    const sidebar = nav.locator("..");
    await expect(
      sidebar.locator(".ct-workspace-label, .staff-rail-label"),
    ).toHaveCount(0);
    expect(
      await nav.evaluate(
        (element) => element.scrollHeight - element.clientHeight,
      ),
    ).toBeLessThanOrEqual(2);
    const link = nav.getByRole("link", {
      name: info.project.name === "control" ? "Role assignments" : "Orders",
      exact: true,
    });
    await link.hover();
    const contrast = () =>
      link.evaluate((element) => {
        const style = getComputedStyle(element);
        const values = (color) => color.match(/\d+/g).slice(0, 3).map(Number);
        const luminance = (color) =>
          values(color)
            .map((channel) => {
              const normalized = channel / 255;
              return normalized <= 0.04045
                ? normalized / 12.92
                : ((normalized + 0.055) / 1.055) ** 2.4;
            })
            .reduce(
              (sum, channel, index) =>
                sum + channel * [0.2126, 0.7152, 0.0722][index],
              0,
            );
        const levels = [
          luminance(style.color),
          luminance(style.backgroundColor),
        ].sort((a, b) => b - a);
        return (levels[0] + 0.05) / (levels[1] + 0.05);
      });
    await expect.poll(contrast).toBeGreaterThan(4.5);
    const empty = page.getByText("No orders to display", { exact: true });
    const card = empty.locator("xpath=ancestor::*[@data-slot='card'][1]");
    const [textBounds, cardBounds] = await Promise.all([
      empty.boundingBox(),
      card.boundingBox(),
    ]);
    expect(
      Math.abs(
        textBounds.x +
          textBounds.width / 2 -
          (cardBounds.x + cardBounds.width / 2),
      ),
    ).toBeLessThan(2);
    if (process.env.SHOPSURE_CAPTURE_DASHBOARD)
      await page.screenshot({
        path: `.local-demo/${info.project.name}-polish-overview-${theme}.png`,
        animations: "disabled",
      });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
}

test("sign-in on the other hostname opens the role's own workspace and restores its session", async ({
  page,
}, info) => {
  const fromControl = info.project.name === "control";
  const target = fromControl ? workspaces.operations : workspaces.control;
  const state = { calls: [], role: target.role, sessions: new Map() };
  await mockApi(page, state);
  await page.goto("/");
  await fill(page);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(
    `http://127.0.0.1:${fromControl ? 4174 : 4175}/`,
  );
  await expect(
    page.getByRole("heading", { name: target.overview, level: 1 }),
  ).toBeVisible();
  expect(state.calls).toHaveLength(1);
  expect(state.transfer).toBeNull();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: target.overview, level: 1 }),
  ).toBeVisible();
});

test("restored dashboard navigation uses the role's live data panels", async ({
  page,
}, info) => {
  const control = info.project.name === "control";
  const state = {
    account: workspaces[info.project.name].role,
    orders: [
      {
        id: "fixture-order",
        status: "packed",
        total_minor: 2575,
        items: [{ name: "Fixture jacket", quantity: 1, size: "M" }],
      },
    ],
    events: [
      {
        id: "fixture-event",
        action: "order_packed",
        subject_id: "fixture-order",
        occurred_at: "2026-11-19T08:00:00Z",
      },
    ],
  };
  await mockApi(page, state);
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Workspace navigation" });
  await expect(
    nav.getByRole("link", {
      name: control ? "Platform Overview" : "Overview",
      exact: true,
    }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Visible orders")).toBeVisible();
  await expect(
    page.getByText("Fixture jacket", { exact: false }),
  ).toBeVisible();
  if (process.env.SHOPSURE_CAPTURE_DASHBOARD) {
    await page.screenshot({
      path: `.local-demo/${info.project.name}-restored-desktop.png`,
      animations: "disabled",
    });
  }
  await nav
    .getByRole("link", { name: control ? "Audit Logs" : "Orders", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: control ? "Audit events" : "Orders",
      level: 2,
    }),
  ).toBeVisible();
  if (control) {
    await expect(
      page.getByText("order packed", { exact: true }).first(),
    ).toBeVisible();
  } else {
    await page.getByRole("button", { name: "Ready for pickup" }).click();
    await expect.poll(() => state.fulfillment).toEqual({ action: "ready" });
    await expect(
      nav.getByRole("link", { name: "Retailers", exact: true }),
    ).toHaveCount(0);
    await nav.getByRole("link", { name: "Demo orders", exact: true }).click();
    await page.getByRole("button", { name: /Demo RE-ORDER/i }).click();
    const fixtureCode = `2000000000.${"A".repeat(32)}`;
    await page
      .getByLabel("Demo collection code", { exact: true })
      .fill(fixtureCode);
    await page
      .getByRole("button", { name: "Collect demo order", exact: true })
      .click();
    await expect(
      page.getByText("Demo order updated: Collected.", { exact: true }),
    ).toBeVisible();
    expect(state.collection).toBe(fixtureCode);
    state.account = "admin";
    await page.goto("/");
  }
  await nav
    .getByRole("link", {
      name: control ? "Role assignments" : "Retailers",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("cell", {
      name: control ? "3" : "Sample | Fixture retailer",
      exact: true,
    }),
  ).toBeVisible();
  if (control) {
    await page
      .getByLabel("New operator password", { exact: true })
      .fill("test-only-fixture-password");
    await page
      .getByRole("button", { name: "Create pickup operator", exact: true })
      .click();
    await expect(
      page.getByText("The Avondale demo pickup operator is ready to sign in.", {
        exact: true,
      }),
    ).toBeVisible();
    expect(state.provisioned).toBe("password");
    await nav.getByRole("link", { name: "Retailers", exact: true }).click();
  }
  await page
    .getByRole("button", { name: "Sample | Fixture retailer", exact: true })
    .click();
  await page
    .getByLabel("Sample retailer name")
    .fill("Updated fixture retailer");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(
    page.getByText("Retailer name saved: Sample | Updated fixture retailer", {
      exact: true,
    }),
  ).toBeVisible();
  expect(state.rename).toEqual({
    expectedName: "Sample | Fixture retailer",
    name: "Updated fixture retailer",
  });
  await nav.getByRole("link", { name: "Demo orders", exact: true }).click();
  await page.getByRole("button", { name: /Demo RE-ORDER/i }).click();
  await page.getByRole("button", { name: "Mark packed", exact: true }).click();
  await expect(
    page.getByText("Demo order updated: Packed.", { exact: true }),
  ).toBeVisible();
  expect(state.demoAction).toBe("pack");
  if (control) {
    await page
      .getByRole("button", { name: "Mark ready for pickup", exact: true })
      .click();
    await page
      .getByRole("button", {
        name: "Generate demo collection code",
        exact: true,
      })
      .click();
    await expect(
      page.getByLabel("Demo collection code (valid for five minutes)"),
    ).toHaveValue(`2000000000.${"A".repeat(32)}`);
  }
  await nav
    .getByRole("link", { name: "Sample catalogue", exact: true })
    .click();
  await page.getByRole("button", { name: "Sample tee", exact: true }).click();
  await page.getByLabel("Base price (USD)", { exact: true }).fill("12.50");
  await page
    .getByRole("button", { name: "Save base price", exact: true })
    .click();
  await expect(
    page.getByText("Sample product base price saved.", { exact: true }),
  ).toBeVisible();
  expect(state.priceEdit).toEqual({ baseMinor: 1250, expectedBaseMinor: 1000 });
  await page.getByRole("combobox", { name: "Stock variant" }).click();
  await page.getByRole("option", { name: "M", exact: true }).click();
  await page.getByLabel("New stock count").fill("6");
  await page.getByRole("combobox", { name: "Adjustment reason" }).click();
  await page.getByRole("option", { name: "Stock recount" }).click();
  await page.getByRole("button", { name: "Save stock", exact: true }).click();
  await expect(
    page.getByText("Variant stock saved.", { exact: true }),
  ).toBeVisible();
  expect(state.stockEdit).toEqual({
    stock: 6,
    expectedVersion: "1",
    reason: "recount",
  });
  await page
    .getByLabel("Product name", { exact: true })
    .fill("Renamed fixture tee");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(
    page.getByText("Sample product name saved.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Sample | Renamed fixture tee",
      exact: true,
    }),
  ).toBeVisible();
  if (control) {
    await nav
      .getByRole("link", { name: "Role assignments", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Fixture staff", exact: true })
      .click();
    await page.getByRole("combobox", { name: "Staff scope" }).click();
    await page.getByRole("option", { name: "Second centre" }).click();
    await page.getByRole("button", { name: "Save assignment" }).click();
    await expect(page.getByText("Staff assignment saved.")).toBeVisible();
    expect(state.staffChange).toEqual({
      role: "pickup_operator",
      scopeId: "second",
      expectedVersion: "1",
    });
    await page.getByRole("button", { name: "Revoke staff access" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Cancel" })
      .click();
    expect(state.staffRevoked).toBeUndefined();
    await page.getByRole("button", { name: "Revoke staff access" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Revoke access" })
      .click();
    await expect(page.getByText("Staff access revoked.")).toBeVisible();
    await expect(page.getByText("No scoped staff assignments")).toBeVisible();
    expect(state.staffChange).toEqual({ role: "revoke", expectedVersion: "2" });
  }
  if (!control) {
    await nav
      .getByRole("link", { name: "Pickup Centres", exact: true })
      .click();
    await expect(
      page.getByRole("cell", { name: "Fixture centre", exact: true }),
    ).toBeVisible();
    await expect(
      nav.getByRole("link", { name: "Invitations", exact: true }),
    ).toHaveCount(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  if (process.env.SHOPSURE_CAPTURE_DASHBOARD) {
    await page.goto("/");
    await expect(page.getByText("Visible orders")).toBeVisible();
    await page.screenshot({
      path: `.local-demo/${info.project.name}-restored-mobile.png`,
      animations: "disabled",
    });
  }
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(
    page.getByRole("navigation", { name: "Mobile workspace navigation" }),
  ).toBeVisible();
});

async function fill(page) {
  await page.getByLabel("Email", { exact: true }).fill("staff@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-only-password");
}

test("workspace copy, layout, labels and contrast across the requested viewports", async ({
  page,
}, info) => {
  const variant = workspaces[info.project.name];
  await mockApi(page, {});
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome back", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText(variant.title, { exact: true })).toBeVisible();
  await expect(
    page.getByText(variant.description, { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute(
    "autocomplete",
    "email",
  );
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "autocomplete",
    "current-password",
  );
  await expect(
    page.getByRole("button", { name: /google|apple|register/i }),
  ).toHaveCount(0);
  await expect(page.locator(".workspace-login-verification")).toBeHidden();
  const evidence = new URL(
    "../../../../docs/verification/workspace-login/",
    import.meta.url,
  );
  if (process.env.SHOPSURE_CAPTURE_LOGIN)
    await mkdir(evidence, { recursive: true });
  for (const [width, height, capture] of [
    [1440, 900, "desktop"],
    [1366, 632, "compact-desktop"],
    [1280, 800],
    [1024, 768],
    [1024, 550],
    [768, 1024, "tablet"],
    [430, 932],
    [390, 844, "mobile"],
    [360, 800],
  ]) {
    await page.setViewportSize({ width, height });
    const hero = page.locator(".workspace-login-visual img");
    await expect
      .poll(() => hero.evaluate((element) => element.naturalWidth))
      .toBeGreaterThan(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const bounds = await page
      .getByRole("button", { name: "Sign in", exact: true })
      .boundingBox();
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
    if (width >= 1024) {
      const password = page.getByLabel("Password", { exact: true });
      const action = page.getByRole("button", { name: "Sign in", exact: true });
      await password.focus();
      await expect(action).toBeInViewport({ ratio: 1 });
      await expect
        .poll(() =>
          page.evaluate(() => ({
            overflow:
              document.documentElement.scrollHeight > window.innerHeight,
            position: window.scrollY,
          })),
        )
        .toEqual({ overflow: false, position: 0 });
      await password.blur();
    }
    const toggle = await page
      .getByRole("button", { name: "Show password" })
      .boundingBox();
    expect(toggle.width).toBeGreaterThanOrEqual(44);
    expect(toggle.height).toBeGreaterThanOrEqual(44);
    if (capture && process.env.SHOPSURE_CAPTURE_LOGIN) {
      await page.screenshot({
        path: fileURLToPath(
          new URL(`${info.project.name}-${capture}.png`, evidence),
        ),
        fullPage: true,
        animations: "disabled",
      });
    }
  }
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations.map(({ id }) => id)).toEqual([]);
  await page.setViewportSize({ width: 390, height: 480 });
  const password = page.getByLabel("Password", { exact: true });
  await password.focus();
  await expect(password).toBeInViewport();
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport();
});

test("a forbidden session stays signed out of workspace data and can log out", async ({
  page,
}) => {
  const state = { forbidden: true };
  await mockApi(page, state);
  await page.goto("/");
  await expect(
    page.getByText("This account does not have access to this workspace."),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Orders" })).toHaveCount(0);
  state.forbidden = false;
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});

test("validates fields and toggles the password with accessible feedback", async ({
  page,
}) => {
  const state = { calls: [] };
  await mockApi(page, state);
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const email = page.getByLabel("Email", { exact: true });
  const password = page.getByLabel("Password", { exact: true });
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription("Enter your email address.");
  await expect(password).toHaveAccessibleDescription("Enter your password.");
  await email.fill("wrong-address");
  await password.fill("some-password");
  await password.press("Enter");
  await expect(email).toHaveAccessibleDescription(
    "Enter a valid email address.",
  );
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  expect(state.calls).toHaveLength(0);
});

test("submits with Enter once, restores the session and logs out", async ({
  page,
}, info) => {
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  const variant = workspaces[info.project.name];
  const state = { calls: [], hold, role: variant.role };
  await mockApi(page, state);
  await page.goto("/");
  await fill(page);
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(
    page.getByRole("button", { name: "Signing in…" }),
  ).toBeDisabled();
  await page.locator("form").evaluate((form) => form.requestSubmit());
  await expect.poll(() => state.calls.length).toBe(1);
  release();
  await expect(
    page.getByRole("heading", { name: variant.overview, level: 1 }),
  ).toBeVisible();
  expect(state.calls).toEqual([
    {
      email: "staff@example.test",
      password: "test-only-password",
      captcha: "fixture-response-1",
    },
  ]);
  await expect
    .poll(() => page.evaluate(() => window.verification.resets))
    .toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
});

test("workspace navigation releases focus when a dialog exit is suspended", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page, {
    account: workspaces[info.project.name].role,
    profile: {
      name: "Workspace Staff",
      email: "staff@example.test",
      session: {
        startedAt: "2026-12-20T08:00:00Z",
        expiresAt: "2026-12-21T08:00:00Z",
      },
    },
  });
  await page.goto("/");
  await page.addStyleTag({
    content:
      '[data-slot="dialog-content"][data-state="closed"] { animation-play-state: paused !important; }',
  });
  const menu = page.getByRole("button", { name: "Open navigation" });
  await menu.click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Settings" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Workspace settings", level: 1 }),
  ).toBeVisible();
  await expect(menu).toBeFocused();

  const search = page.getByRole("button", { name: "Find a workspace section" });
  await search.click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Overview" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("heading", {
      name: workspaces[info.project.name].overview,
      level: 1,
    }),
  ).toBeVisible();
  await expect(search).toBeFocused();
  await search.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(search).toBeFocused();
});

test("legacy mobile bookmark opens Overview after sign-in and refresh", async ({
  page,
}, info) => {
  const variant = workspaces[info.project.name];
  const alias = `/${info.project.name}`;
  const overview = page.getByRole("heading", {
    name: variant.overview,
    level: 1,
  });
  await mockApi(page, { calls: [], role: variant.role });
  await page.goto(alias);
  await fill(page);
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(overview).toBeVisible();
  await page.reload();
  await expect(overview).toBeVisible();
  const other = info.project.name === "control" ? "/operations" : "/control";
  await page.goto(other);
  await expect(
    page.getByRole("heading", { name: "Page not found", level: 1 }),
  ).toBeVisible();
});

test("focuses generic credentials errors and denies a role outside the workspace", async ({
  page,
}) => {
  const state = { calls: [], invalid: true, role: "customer" };
  await mockApi(page, state);
  await page.goto("/");
  await fill(page);
  await page.getByLabel("Password", { exact: true }).press("Enter");
  const error = page.getByRole("alert", { name: "" });
  await expect(error).toHaveText("The email or password was not accepted.");
  await expect(error).toBeFocused();
  await expect
    .poll(() => page.evaluate(() => window.verification.resets))
    .toBe(1);
  state.invalid = false;
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("This account does not have access to this workspace."),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Orders" })).toHaveCount(0);
  expect(state.calls.map((call) => call.captcha)).toEqual([
    "fixture-response-1",
    "fixture-response-2",
  ]);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});

test("retries session lookup and sign-in after network failure", async ({
  page,
}, info) => {
  const variant = workspaces[info.project.name];
  const state = {
    calls: [],
    offline: true,
    loginOffline: true,
    role: variant.role,
  };
  await mockApi(page, state);
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "ShopSure is temporarily unavailable.",
  );
  await expect(page.getByRole("alert")).toBeFocused();
  state.offline = false;
  await page.getByRole("button", { name: "Retry" }).click();
  await fill(page);
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(page.getByRole("alert")).toContainText(
    "ShopSure is temporarily unavailable.",
  );
  state.loginOffline = false;
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(
    page.getByRole("heading", { name: variant.overview }),
  ).toBeVisible();
  expect(state.calls.map((call) => call.captcha)).toEqual([
    "fixture-response-1",
    "fixture-response-2",
  ]);
});

test("blocks submission while the script is down and loads a fresh challenge on Retry", async ({
  page,
}, info) => {
  const state = {
    calls: [],
    scriptOffline: true,
    role: workspaces[info.project.name].role,
  };
  await mockApi(page, state);
  await page.goto("/");
  await fill(page);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Verification could not load.",
  );
  expect(state.calls).toHaveLength(0);
  state.scriptOffline = false;
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  expect(state.calls[0].captcha).toBe("fixture-response-1");
});

for (const [width, height, size] of [
  [360, 800, "compact"],
  [390, 844, "flexible"],
]) {
  test(`reveals an interactive ${size} widget at ${width}×${height} only when needed`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const state = { calls: [], interactive: true };
    await mockApi(page, state);
    await page.goto("/");
    await fill(page);
    const host = page.locator(".workspace-login-verification");
    await expect(host).toBeHidden();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const challenge = page.getByRole("button", {
      name: "Complete verification",
    });
    await expect(challenge).toBeInViewport({ ratio: 1 });
    expect(
      await host.evaluate((element) => getComputedStyle(element).animationName),
    ).toBe("none");
    expect(
      await page.evaluate(() => {
        const { renders, appearance, execution, size } = window.verification;
        return { renders, appearance, execution, size };
      }),
    ).toEqual({
      renders: 1,
      appearance: "interaction-only",
      execution: "execute",
      size,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await challenge.click();
    await expect(page.getByRole("alert")).toContainText(
      "Verification failed or expired.",
    );
    await expect(host).toBeHidden();
    expect(state.calls).toHaveLength(0);
    expect(await page.evaluate(() => window.verification.resets)).toBe(1);
  });
}

test("staff privately opens a verification image and records a revision-checked review", async ({
  page,
}, info) => {
  const state = {
    account: info.project.name === "control" ? "superadmin" : "admin",
    pilotRetailer: true,
    applications: [
      {
        id: "fixture-application",
        shop_name: "Fixture shop",
        legal_name: "Fixture applicant",
        revision: "current",
      },
    ],
  };
  await mockApi(page, state);
  await page.goto("/retailers");
  await expect(
    page.getByText("Select a shop from the queue to open its application."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fixture shop", exact: true }).click();
  const review = page.getByRole("region", {
    name: "Retailer review",
    exact: true,
  });
  await expect(review).toBeFocused();
  await expect(review.getByText("Fixture applicant")).toBeVisible();
  await expect(
    review.getByRole("region", { name: "Decision", exact: true }),
  ).toBeVisible();
  expect(state.documentReads).toBeUndefined();
  await expect(
    page.getByRole("button", { name: "Approve", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "View verification image" }).click();
  await page.getByRole("button", { name: "Retry image" }).click();
  const picture = page.getByRole("img", {
    name: "Verification image for Fixture shop",
  });
  await expect(picture).toBeVisible();
  await expect
    .poll(() => picture.evaluate((image) => image.naturalWidth))
    .toBeGreaterThan(0);
  const change = page.getByRole("button", {
    name: "Request changes",
    exact: true,
  });
  await expect(change).toBeDisabled();
  await page
    .getByLabel("Reason shown to the applicant")
    .fill("Correct the shop name");
  await change.click();
  await expect(
    page.getByText("No retailer applications to display"),
  ).toBeVisible();
  expect(state.decision).toEqual({
    status: "changes_requested",
    revision: "current",
    reason: "Correct the shop name",
  });
});

test("Operations can read commission and page through recorded paid orders", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "operations",
    "Commission reconciliation is in Operations.",
  );
  const row = {
    id: "order-first",
    placed_at: "2026-12-21T07:00:00.123456Z",
    commission_bps: 1500,
    commission_minor: "152",
    merchandise_minor: "1010",
  };
  await mockApi(page, {
    account: "admin",
    commissionOrders: [
      { items: [row], next_cursor: { before: row.placed_at, order: row.id } },
      {
        items: [
          {
            ...row,
            id: "order-second",
            commission_bps: 1000,
            commission_minor: "101",
          },
        ],
        next_cursor: null,
      },
    ],
  });
  await page.goto("/retailers");
  await page.getByRole("button", { name: /Sample.*retailer/i }).click();
  await expect(
    page.getByRole("heading", { name: "Recorded commission" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Paid order commission" })
      .getByText("$1.52", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "Paid order commission" })
      .getByText("$1.01", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Next page", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Previous page", exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Paid order commission" })
      .getByText("$1.52", { exact: true }),
  ).toBeVisible();
});

test("retailer evidence follows the status selector and Operations can change retention", async ({
  page,
}, info) => {
  const control = info.project.name === "control";
  const state = {
    account: control ? "superadmin" : "admin",
    pilotRetailer: true,
    retailerEvidence: true,
    retention: { days: 90, revision: "policy-current" },
    accessRows: [
      {
        id: "fixture-application",
        shop_name: "Retained shop",
        legal_name: "Fixture applicant",
        status: "rejected",
        revision: "reviewed",
        evidence_available: true,
        has_document: true,
        has_business_registration: true,
        has_business_operating_document: true,
      },
      {
        id: "fixture-expired",
        shop_name: "Expired shop",
        legal_name: "Fixture applicant",
        status: "rejected",
        revision: "expired",
        evidence_available: false,
        has_document: true,
      },
    ],
    documentReads: 1,
  };
  await mockApi(page, state);
  await page.goto("/retailers");
  await page.getByRole("combobox", { name: "Application status" }).click();
  await page.getByRole("option", { name: "Denied applications" }).click();
  await page
    .getByRole("button", { name: "Retained shop", exact: true })
    .click();
  await page.getByRole("button", { name: "View identity document" }).click();
  await expect(
    page.getByRole("img", { name: "identity document" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "View registration certificate" })
    .click();
  const enlarge = page.getByRole("button", {
    name: "Enlarge registration certificate",
  });
  await enlarge.click();
  const document = page.getByRole("dialog", { name: "Verification document" });
  await expect(
    document.getByRole("img", { name: "registration certificate" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(document).toHaveCount(0);
  await expect(enlarge).toBeFocused();
  await page.getByRole("button", { name: "View operating document" }).click();
  const pdfDownload = page.waitForEvent("download");
  await page
    .getByRole("link", { name: "Download operating document (PDF)" })
    .click();
  expect((await pdfDownload).suggestedFilename()).toBe(
    "operating-document.pdf",
  );
  await page.getByRole("button", { name: "Expired shop", exact: true }).click();
  await expect(
    page.getByText("The retention period for these documents has ended."),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "identity document" }),
  ).toHaveCount(0);
  const retention = page.getByRole("spinbutton", {
    name: "Days after denial or shop closure",
  });
  if (control) {
    await expect(retention).toHaveCount(0);
  } else {
    await expect(retention).toHaveValue("90");
    await retention.fill("120");
    await page.getByRole("button", { name: "Save retention policy" }).click();
    await expect(page.getByText("Document retention saved.")).toBeVisible();
    expect(state.retentionUpdate).toEqual({
      days: 120,
      revision: "policy-current",
    });
  }
});

test("staff retries the pickup centre list and assigns a centre on approval", async ({
  page,
}, info) => {
  const state = {
    account: info.project.name === "control" ? "superadmin" : "admin",
    pilotRetailer: true,
    documentReads: 1,
    pickupSitesFail: true,
    applications: [
      {
        id: "fixture-application",
        shop_name: "Fixture shop",
        legal_name: "Fixture applicant",
        revision: "current",
      },
    ],
  };
  await mockApi(page, state);
  await page.goto("/retailers");
  await page.getByRole("button", { name: "Fixture shop", exact: true }).click();
  await page.getByRole("button", { name: "View verification image" }).click();
  const approve = page.getByRole("button", { name: "Approve", exact: true });
  await expect(approve).toBeDisabled();
  await page.getByRole("button", { name: "Retry pickup centres" }).click();
  await page.getByRole("combobox", { name: "Pickup centre" }).click();
  await page.getByRole("option", { name: "Fixture centre" }).click();
  await expect(
    page.getByRole("heading", { name: "Business documents" }),
  ).toHaveCount(0);
  await expect(approve).toBeEnabled();
  if (
    info.project.name === "operations" &&
    process.env.SHOPSURE_RETAILER_REVIEW_CAPTURE
  ) {
    const evidence = await page
      .getByRole("region", { name: "Verification evidence" })
      .boundingBox();
    const decision = await page
      .getByRole("region", { name: "Decision" })
      .boundingBox();
    expect(decision.y).toBeCloseTo(evidence.y, 0);
    expect(decision.x).toBeGreaterThan(evidence.x);
    await page.setViewportSize({ width: 1680, height: 1050 });
    await page
      .getByRole("region", { name: "Retailer review", exact: true })
      .evaluate((review) => review.scrollIntoView({ block: "center" }));
    await page.screenshot({
      path: process.env.SHOPSURE_RETAILER_REVIEW_CAPTURE,
      animations: "disabled",
    });
  }
  await approve.click();
  await expect(
    page.getByText("No retailer applications to display"),
  ).toBeVisible();
  expect(state.decision).toEqual({
    status: "approved",
    revision: "current",
    pickup_site_id: "fixture-centre",
  });
});

test("staff can suspend retailer access and reinstate a suspended retailer", async ({
  page,
}, info) => {
  const state = {
    account: info.project.name === "control" ? "superadmin" : "admin",
    pilotRetailer: true,
    accessRows: [
      {
        id: "fixture-access",
        shop_name: "Fixture access shop",
        legal_name: "Fixture applicant",
        revision: "approved-revision",
        status: "approved",
      },
    ],
    accessActions: [],
  };
  await mockApi(page, state);
  await page.goto("/retailers");
  const retailer = page.getByRole("button", {
    name: "Fixture access shop",
    exact: true,
  });
  await retailer.click();
  await page
    .getByRole("button", { name: "Suspend access", exact: true })
    .click();
  const dialog = page.getByRole("alertdialog");
  const suspend = dialog.getByRole("button", {
    name: "Suspend access",
    exact: true,
  });
  await expect(suspend).toBeDisabled();
  await dialog
    .getByLabel("Reason for suspension")
    .fill("Review shop information");
  await suspend.click();
  await expect(
    page.getByText("No approved retailers to display"),
  ).toBeVisible();
  await retailer.click();
  await page
    .getByRole("button", { name: "Reinstate access", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Reinstate access", exact: true })
    .click();
  await expect(
    page.getByText("No suspended retailers to display"),
  ).toBeVisible();
  expect(state.accessActions).toEqual([
    {
      action: "suspend",
      revision: "approved-revision",
      reason: "Review shop information",
    },
    { action: "reinstate", revision: "suspended-revision" },
  ]);
});

test("staff can reach a newer approved retailer and return to the previous page", async ({
  page,
}, info) => {
  await mockApi(page, {
    account: info.project.name === "control" ? "superadmin" : "admin",
    pilotRetailer: true,
    accessRows: Array.from({ length: 11 }, (_, index) => ({
      id: `queue-${index}`,
      shop_name: `Queue shop ${index}`,
      legal_name: "Fixture applicant",
      revision: "approved-revision",
      status: "approved",
    })),
  });
  await page.goto("/retailers");
  const next = page.getByRole("button", {
    name: "Next page of approved retailers",
  });
  const previous = page.getByRole("button", {
    name: "Previous page of approved retailers",
  });
  const earliest = page.getByRole("button", {
    name: "Queue shop 0",
    exact: true,
  });
  const latest = page.getByRole("button", {
    name: "Queue shop 10",
    exact: true,
  });
  await expect(earliest).toBeVisible();
  await expect(latest).toHaveCount(0);
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(earliest).toHaveCount(0);
  await expect(next).toBeDisabled();
  await latest.click();
  await expect(
    page.getByRole("button", { name: "Suspend access" }),
  ).toBeVisible();
  await previous.click();
  await expect(earliest).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Suspend access" }),
  ).toHaveCount(0);
});

test("Operations configures route pricing and a fixed city collection fee", async ({
  page,
}, info) => {
  test.skip(
    info.project.name === "control",
    "Operations administers collection pricing",
  );
  const centres = [
    {
      id: "harare-hub",
      name: "Fixture Harare hub",
      active: true,
      city: "Harare",
      fixed_minor: 0,
    },
    {
      id: "gweru-centre",
      name: "Fixture Gweru centre",
      active: true,
      city: null,
      fixed_minor: null,
    },
  ];
  const collectionRates = {
    centres,
    tariff: {
      revision: "revision-0",
      per_km_milli_minor: null,
      base_minor: 0,
      minimum_minor: 0,
    },
    writes: [],
  };
  await mockApi(page, {
    account: "admin",
    pilotFulfilment: true,
    centres,
    collectionRates,
  });
  await page.goto("/centres");
  await page.getByLabel("USD per kilometre").fill("0.029");
  await page.getByLabel("Base charge in USD").fill("1.25");
  await page.getByLabel("Minimum in USD").fill("2.00");
  await page.getByRole("button", { name: "Save default tariff" }).click();
  await expect(
    page.getByRole("button", { name: "Save default tariff" }),
  ).toBeDisabled();
  await page.getByRole("combobox", { name: "Collection destination" }).click();
  await page.getByRole("option", { name: "Fixture Gweru centre" }).click();
  await page.getByLabel("Customer collection city").fill("Gweru");
  await page.getByRole("button", { name: "Save centre pricing" }).click();
  await expect(
    page.getByRole("button", { name: "Save centre pricing" }),
  ).toBeDisabled();
  await page.getByRole("combobox", { name: "Origin fulfilment hub" }).click();
  await page.getByRole("option", { name: "Fixture Harare hub" }).click();
  await page.getByLabel("Road distance in km").fill("275.125");
  await page.getByRole("button", { name: "Save route distance" }).click();
  await expect(page.getByText("275.125 km", { exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Pricing method" }).click();
  await page.getByRole("option", { name: "Fixed shipping price" }).click();
  await page.getByLabel("Fixed price in USD").fill("4.75");
  await page.getByRole("button", { name: "Save centre pricing" }).click();
  await expect.poll(() => collectionRates.writes.length).toBe(4);
  expect(collectionRates.writes).toEqual([
    {
      type: "tariff",
      per_km_milli_minor: 2900,
      base_minor: 125,
      minimum_minor: 200,
      expected_revision: "revision-0",
    },
    {
      type: "destination",
      centre_id: "gweru-centre",
      city: "Gweru",
      fixed_minor: null,
      expected_revision: "revision-1",
    },
    {
      type: "route",
      centre_id: "gweru-centre",
      origin_id: "harare-hub",
      distance_m: 275125,
      expected_revision: "revision-2",
    },
    {
      type: "destination",
      centre_id: "gweru-centre",
      city: "Gweru",
      fixed_minor: 475,
      expected_revision: "revision-3",
    },
  ]);
});

test("staff can create and edit a centre and sees why an assigned centre stays open", async ({
  page,
}, info) => {
  test.skip(
    info.project.name === "control",
    "Operations owns the pickup-centre directory",
  );
  const state = {
    account: "admin",
    pilotFulfilment: true,
    centres: [
      { id: "assigned-centre", name: "Assigned fixture centre", active: true },
    ],
  };
  await mockApi(page, state);
  await page.goto("/centres");
  await page
    .getByLabel("Centre name", { exact: true })
    .fill("New fixture centre");
  await page.getByRole("button", { name: "Create centre" }).click();
  await page
    .getByRole("button", { name: "New fixture centre", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "Open for pickup" }).uncheck();
  await page.getByRole("button", { name: "Save centre" }).click();
  await expect(
    page.getByRole("cell", { name: "Closed", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Assigned fixture centre", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "Open for pickup" }).uncheck();
  await page.getByRole("button", { name: "Save centre" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "active assignment or order",
  );
});

test("Control offers only revocation for a courier and explains an active assignment", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "control", "Control manages staff access");
  const state = {
    account: "superadmin",
    staffInvitations: true,
    staffAssignment: {
      name: "Fixture courier",
      role: "deliverer",
      scopeName: null,
      scopeId: null,
      version: "42",
    },
    staffRevokeError: "staff_courier_in_use",
  };
  await mockApi(page, state);
  await page.goto("/roles");
  const courier = page.getByRole("button", { name: "Fixture courier" });
  await courier.click();
  await expect(page.getByRole("combobox", { name: "Staff role" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("combobox", { name: "Staff scope" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Save assignment" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Revoke staff access" }).click();
  const confirmation = page.getByRole("alertdialog");
  await confirmation.getByRole("button", { name: "Revoke access" }).click();
  await expect(confirmation.getByRole("alert")).toContainText(
    "This courier has active deliveries.",
  );
  expect(state.staffChange).toEqual({ role: "revoke", expectedVersion: "42" });
  expect(state.staffRevoked).toBeUndefined();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(courier).toBeVisible();
});

test("Control creates a staff invitation and displays its code for manual sharing", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "control", "Control issues invitations");
  const email = "new-staff@example.invalid";
  const code = "A".repeat(43);
  const state = {
    account: "superadmin",
    staffInvitations: true,
    invitationIssues: [],
    issuedInvitation: {
      id: "a1880000-0000-4000-8000-000000000001",
      code,
      expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    },
  };
  const requestUrls = [];
  page.on("request", (request) => requestUrls.push(request.url()));
  await mockApi(page, state);
  await page.goto("/roles");
  await expect(
    page.getByText("Create staff invitation", { exact: true }),
  ).toBeVisible();
  const role = page.getByRole("combobox", { name: "Invitation role" });
  await expect(role).toContainText("Choose a role");
  await page.getByRole("textbox", { name: "Staff email" }).fill(email);
  await role.click();
  await page
    .getByRole("option", { name: "Administrator", exact: true })
    .click();
  await page.getByRole("button", { name: "Create invitation" }).click();
  const codeField = page.getByRole("textbox", { name: "Invitation code" });
  await expect(codeField).toHaveValue(code);
  await expect(codeField).not.toBeEditable();
  expect(state.invitationIssues).toEqual([{ email, role: "admin" }]);
  await expect(
    page.getByRole("link", { name: "Open the invitation page" }),
  ).toHaveAttribute("href", /\/staff-invitation$/);
  expect(requestUrls.some((url) => url.includes(code))).toBe(false);
  expect(page.url()).not.toContain(code);
  await expect(page.getByText(/invitation (?:was )?sent/i)).toHaveCount(0);
});

test("Operations invites fulfilment staff to an open centre", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "operations",
    "Operations issues fulfilment invitations",
  );
  const email = "centre-staff@example.invalid";
  const id = "a1880000-0000-4000-8000-000000000001";
  const state = {
    account: "admin",
    operationsInvitations: true,
    pilotFulfilment: true,
    centres: [
      { id, name: "Open fixture centre", active: true },
      { id: "closed-centre", name: "Closed fixture centre", active: false },
    ],
    invitationIssues: [],
    issuedInvitation: {
      id,
      code: "A".repeat(43),
      expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    },
  };
  await mockApi(page, state);
  await page.goto("/centres");
  await expect(page.getByText("Invite fulfilment staff")).toBeVisible();
  await page.getByRole("textbox", { name: "Staff email" }).fill(email);
  await page.getByRole("combobox", { name: "Invitation role" }).click();
  await expect(
    page.getByRole("option", { name: "Deliverer", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("option", { name: "Administrator", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("option", { name: "Collection Centre operator", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Pickup centre for invitation" })
    .click();
  await expect(
    page.getByRole("option", { name: "Closed fixture centre", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("option", { name: "Open fixture centre", exact: true })
    .click();
  await page.getByRole("button", { name: "Create invitation" }).click();
  await expect(
    page.getByRole("textbox", { name: "Invitation code" }),
  ).toHaveValue(state.issuedInvitation.code);
  expect(state.invitationIssues).toEqual([
    { email, role: "pickup_operator", pickup_site_id: id },
  ]);
});

test("signed-out Operations accepts an invitation and returns to staff sign-in", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "operations",
    "Operations accepts invitations",
  );
  const fields = {
    email: "invited-person@example.invalid",
    code: "A".repeat(43),
    name: "Invited fixture operator",
    password: "Fixture password for invitation 42!",
  };
  const state = { invitationRedemptions: [], calls: [] };
  await mockApi(page, state);
  await page.goto("/staff-invitation");
  await page.getByLabel("Staff email", { exact: true }).fill(fields.email);
  await page.getByLabel("Invitation code", { exact: true }).fill(fields.code);
  await page.getByLabel("Full name", { exact: true }).fill(fields.name);
  await page.getByLabel("New password", { exact: true }).fill(fields.password);
  await page.getByRole("button", { name: "Accept invitation" }).click();
  await expect(page.getByText(/Invitation accepted/)).toBeVisible();
  expect(state.invitationRedemptions).toEqual([fields]);
  expect(state.calls).toEqual([]);
  expect(page.url()).not.toContain(fields.code);
  await page.getByRole("link", { name: "Back to Operations sign-in" }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  expect(state.calls).toEqual([]);
});

test("Operations leaves invitation fields unavailable when the API returns 404", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "operations",
    "Operations accepts invitations",
  );
  const state = { invitationRedemptions: [], invitationsUnavailable: true };
  await mockApi(page, state);
  await page.goto("/staff-invitation");
  await expect(
    page.getByText("Staff invitations are unavailable in this workspace."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Accept invitation" }),
  ).toHaveCount(0);
  await expect(page.getByLabel("Invitation code")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Back to Operations sign-in" }),
  ).toBeVisible();
  expect(state.invitationRedemptions).toEqual([]);
});

test("staff withdraws a pilot listing and restores it as draft", async ({
  page,
}, info) => {
  const state = {
    account: info.project.name === "control" ? "superadmin" : "admin",
    pilotListings: [
      {
        id: "fixture-listing",
        name: "Fixture listing",
        retailer: "Fixture shop",
        active: true,
        blocked: false,
      },
      {
        id: "other-listing",
        name: "Other listing",
        retailer: "Fixture shop",
        active: true,
        blocked: false,
      },
    ],
  };
  await mockApi(page, state);
  await page.goto("/catalogue");
  await page
    .getByRole("button", { name: "Fixture listing", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Withdraw listing", exact: true })
    .click();
  await expect(
    page.getByRole("cell", { name: "Withdrawn", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Published", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Fixture listing", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Restore as draft", exact: true })
    .click();
  await expect(
    page.getByRole("cell", { name: "Draft", exact: true }),
  ).toBeVisible();
});

test.describe("pilot fulfilment workspace", () => {
  test("staff applies search filters, follows order cursors and clears an empty result", async ({
    page,
  }, info) => {
    const control = info.project.name === "control";
    const firstId = "a1840000-0000-4000-8000-000000000025";
    const lastId = "a1840000-0000-4000-8000-000000000026";
    const packed = (id, name) => ({
      id,
      method: "pickup",
      status: "pilot_packed",
      items: [{ name, quantity: 1 }],
    });
    const state = {
      account: control ? "superadmin" : "admin",
      pilotFulfilment: true,
      pilotOrder: {
        id: "fixture-order",
        method: "pickup",
        status: "pilot_confirmed",
        items: [{ name: "Priority fixture order", quantity: 1 }],
      },
      fulfilmentQueries: [],
      pilotOrderSearch: ({ reference, status, after }) => {
        if (reference !== "A1840000" || status !== "pilot_packed")
          return { orders: [], next_cursor: null };
        return after === firstId
          ? {
              orders: [packed(lastId, "Later search order")],
              next_cursor: null,
            }
          : {
              orders: [packed(firstId, "First search order")],
              next_cursor: firstId,
            };
      },
    };
    await mockApi(page, state);
    await page.goto(control ? "/orders" : "/shipments");
    await expect(page.getByText(/Priority fixture order/)).toBeVisible();
    expect(state.fulfilmentQueries).toEqual([{}]);

    const reference = page.getByRole("textbox", { name: "Order reference" });
    const status = page.getByRole("combobox", { name: "Order status" });
    const apply = page.getByRole("button", { name: "Search orders" });
    await reference.fill("A1840000");
    await status.click();
    await page.getByRole("option", { name: "Packed", exact: true }).click();
    expect(state.fulfilmentQueries).toEqual([{}]);
    await apply.click();
    await expect(page.getByText(/First search order/)).toBeVisible();
    await expect(page.getByText(/Priority fixture order/)).toHaveCount(0);
    const previous = page.getByRole("button", { name: "Previous page" });
    const next = page.getByRole("button", { name: "Next page" });
    await expect(previous).toBeDisabled();
    await next.click();
    await expect(page.getByText(/Later search order/)).toBeVisible();
    await expect(page.getByText(/First search order/)).toHaveCount(0);
    await expect(next).toBeDisabled();
    await previous.click();
    await expect(page.getByText(/First search order/)).toBeVisible();
    await reference.fill("DEADBEEF");
    await apply.click();
    await expect(page.getByText("No matching pilot orders")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page.getByText(/Priority fixture order/)).toBeVisible();
    await expect(reference).toHaveValue("");
    await expect(status).toContainText("All statuses");

    const query = { paged: "1", reference: "A1840000", status: "pilot_packed" };
    expect(state.fulfilmentQueries).toEqual([
      {},
      query,
      { ...query, after: firstId },
      query,
      { ...query, reference: "DEADBEEF" },
      {},
    ]);
  });

  test("requires Studio readiness before packing a connected order", async ({
    page,
  }, info) => {
    const state = {
      account: info.project.name === "control" ? "superadmin" : "admin",
      pilotFulfilment: true,
      pilotOrder: {
        id: "fixture-order",
        method: "pickup",
        status: "pilot_confirmed",
        retailer_ready: false,
        studio_name: "Fixture Apparel",
        items: [{ name: "Fixture tee", quantity: 1 }],
      },
      pilotActions: [],
    };
    await mockApi(page, state);
    await page.goto("/orders");
    const pack = page.getByRole("button", { name: "Mark packed" });

    await expect(pack).toBeDisabled();
    await expect(
      page.getByText("Waiting for Fixture Apparel to mark the order ready."),
    ).toBeVisible();
    expect(state.pilotActions).toEqual([]);

    state.pilotOrder.retailer_ready = true;
    await page.reload();
    await expect(page.getByText("Ready in Studio")).toBeVisible();
    await expect(pack).toBeEnabled();

    delete state.pilotOrder.retailer_ready;
    await page.reload();
    await expect(pack).toBeEnabled();
    await expect(page.getByText("Ready in Studio")).toHaveCount(0);
  });

  for (const pickup of [false, true]) {
    test(
      pickup
        ? "centre receives an order and releases it with the pickup code"
        : "admin packs an order and assigns a courier",
      async ({ page }, info) => {
        const control = info.project.name === "control";
        test.skip(pickup && control, "Pickup operators use Operations");
        const state = {
          account: pickup
            ? "pickup_operator"
            : control
              ? "superadmin"
              : "admin",
          pilotFulfilment: true,
          pilotOrder: {
            id: "fixture-order",
            method: "pickup",
            status: pickup ? "pilot_in_transit" : "pilot_confirmed",
            items: [{ name: "Fixture tee", quantity: 2, size: "M" }],
          },
          pilotActions: [],
        };
        await page.setViewportSize({ width: pickup ? 1280 : 390, height: 844 });
        await mockApi(page, state);
        await page.goto("/orders");
        await expect(
          page.getByRole("heading", { name: "No-payment fulfilment" }),
        ).toBeVisible();
        await expect(
          page.getByRole("button", { name: "Search orders" }),
        ).toHaveCount(0);
        await expect(page.getByText(/Fixture tee/)).toBeVisible();
        await expect(
          page.getByRole("heading", {
            name: "Payment checkout orders",
            exact: true,
          }),
        ).toBeVisible();
        await expect(
          page.getByText("No orders to display", { exact: true }),
        ).toHaveCount(0);
        if (pickup) {
          await page.getByRole("button", { name: "Receive at centre" }).click();
          const code = page.getByRole("textbox", { name: "Pickup code" });
          const release = page.getByRole("button", { name: "Release pickup" });
          await code.fill("0000000000000000");
          await release.click();
          await expect(
            page.getByText("Check the pickup code and try again."),
          ).toBeVisible();
          await code.fill("ab0123456789cdef");
          await release.click();
          await expect(
            page.getByText("Collected", { exact: true }),
          ).toBeVisible();
          expect(state.pilotActions).toEqual([
            { action: "receive" },
            { action: "release", code: "0000000000000000" },
            { action: "release", code: "AB0123456789CDEF" },
          ]);
        } else {
          await page.getByRole("button", { name: "Mark packed" }).click();
          await page.getByRole("combobox", { name: "Courier" }).click();
          await page.getByRole("option", { name: "Fixture courier" }).click();
          await page.getByRole("button", { name: "Assign courier" }).click();
          await expect(
            page.getByText("Courier assigned", { exact: true }),
          ).toBeVisible();
          expect(state.pilotActions).toEqual([
            { action: "pack" },
            { action: "assign", courier_id: "fixture-courier" },
          ]);
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(page.viewportSize().width);
      },
    );
  }
});

test("product rename keeps the draft through validation, conflicts and an ambiguous response", async ({
  page,
}, info) => {
  const state = {
    account: info.project.name === "control" ? "superadmin" : "admin",
    nameInvalid: true,
  };
  await mockApi(page, state);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    (theme) => localStorage.setItem("shopsure-ui-theme", theme),
    info.project.name === "control" ? "dark" : "light",
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Marketplace activity" }),
  ).toBeVisible();
  await expect(
    page
      .getByText("Real orders", { exact: true })
      .locator("..")
      .getByText("0", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByText("Collected", { exact: true })
      .locator("..")
      .getByText("1", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Sample catalogue", exact: true })
    .click();
  await page.getByRole("button", { name: "Sample tee", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  const input = page.getByLabel("Product name", { exact: true });
  await input.fill("My retained draft");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Use a different name.");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("My retained draft");
  state.nameInvalid = false;
  state.nameConflict = true;
  await input.fill("My reviewed draft");
  await input.press("Enter");
  await expect(page.getByRole("alert")).toContainText("record changed");
  await expect(input).toHaveValue("My reviewed draft");
  await expect(
    page.getByRole("button", { name: "Save name", exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole("alert")).toBeFocused();
  const audit = await new AxeBuilder({ page })
    .include('form:has(input[name="sample-record-name"])')
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  if (process.env.SHOPSURE_CAPTURE_DASHBOARD) {
    await page.screenshot({
      path: info.outputPath("rename-conflict.png"),
      animations: "disabled",
    });
  }
  await page.getByRole("button", { name: "Check current name" }).click();
  await expect(
    page.getByText("Sample | Changed elsewhere", { exact: true }).last(),
  ).toBeVisible();
  state.nameConflict = false;
  state.nameOffline = true;
  let release;
  state.nameHold = new Promise((resolve) => {
    release = resolve;
  });
  await input.press("Enter");
  await expect(page.getByRole("button", { name: "Saving…" })).toBeDisabled();
  await input.press("Enter");
  release();
  await expect(page.getByRole("alert")).toContainText("could not confirm");
  await expect(page.getByText("Sample product name saved.")).toHaveCount(0);
  await page.getByRole("button", { name: "Check current name" }).click();
  await expect(
    page.getByText("The current product name matches your draft."),
  ).toBeVisible();
  await expect(input).toHaveValue("My reviewed draft");
  expect(state.nameRequests).toBe(3);
  state.nameOffline = false;
  state.nameRateLimited = true;
  await input.fill("Name after retry delay");
  await input.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Too many requests");
  const saveReviewed = page.getByRole("button", { name: "Save reviewed name" });
  await expect(saveReviewed).toBeDisabled();
  await expect(input).toHaveValue("Name after retry delay");
  state.nameRateLimited = false;
  await expect(saveReviewed).toBeEnabled();
  await saveReviewed.click();
  await expect(
    page.getByText("Sample product name saved.", { exact: true }),
  ).toBeVisible();
  expect(state.nameRequests).toBe(5);
});

test("staff catalogue keeps fixture actions out of the regular workspace", async ({
  page,
}, info) => {
  await mockApi(page, {
    account: info.project.name === "control" ? "superadmin" : "admin",
    isolatedFixtures: false,
    pilotListings: [],
  });
  await page.goto("/");
  const navigation = page.getByRole("navigation", {
    name: "Workspace navigation",
  });
  await navigation
    .getByRole("link", { name: "Catalogue", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Product listings", exact: true }),
  ).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: "Demo orders" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Sample catalogue" }),
  ).toHaveCount(0);
  await page.goto("/demo-orders");
  await expect(
    page.getByRole("heading", { name: "Page not found", level: 1 }),
  ).toBeVisible();
});

test("base price preserves a draft and checks persisted state before another write", async ({
  page,
}, info) => {
  const state = {
    account: info.project.name === "control" ? "superadmin" : "admin",
    priceConflict: true,
  };
  await mockApi(page, state);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    (theme) => localStorage.setItem("shopsure-ui-theme", theme),
    info.project.name === "control" ? "dark" : "light",
  );
  await page.goto("/");
  await page
    .getByRole("link", { name: "Sample catalogue", exact: true })
    .click();
  await page.getByRole("button", { name: "Sample tee", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  const input = page.getByLabel("Base price (USD)", { exact: true });
  const save = page.getByRole("button", { name: "Save base price" });
  const check = page.getByRole("button", { name: "Check current price" });

  await input.fill("0");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(save).toBeDisabled();
  await input.fill("12.50");
  await input.press("Enter");
  await expect(page.getByRole("alert")).toContainText("record changed");
  await expect(page.getByRole("alert")).toBeFocused();
  await expect(input).toHaveValue("12.50");
  await expect(save).toBeDisabled();
  await input.press("Enter");
  expect(state.priceRequests).toBe(1);
  const audit = await new AxeBuilder({ page })
    .include('form:has(input[name="sample-base-price"])')
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  if (process.env.SHOPSURE_CAPTURE_DASHBOARD) {
    await page.screenshot({
      path: info.outputPath("price-conflict.png"),
      animations: "disabled",
    });
  }

  await check.click();
  await expect(
    page.getByText(/Current saved base price is \$11.00/),
  ).toBeVisible();
  await expect(input).toHaveValue("12.50");
  state.priceConflict = false;
  state.priceOffline = true;
  let release;
  state.priceHold = new Promise((resolve) => {
    release = resolve;
  });
  await input.press("Enter");
  await expect(
    page.getByRole("button", { name: "Saving price…" }),
  ).toBeDisabled();
  await input.press("Enter");
  release();
  await expect(page.getByRole("alert")).toContainText("could not confirm");
  await expect(page.getByText("Sample product base price saved.")).toHaveCount(
    0,
  );
  await expect(save).toBeDisabled();
  expect(state.priceRequests).toBe(2);
  expect(state.priceEdit).toEqual({ baseMinor: 1250, expectedBaseMinor: 1100 });

  await check.click();
  await expect(
    page.getByText("The current base price matches your draft."),
  ).toBeVisible();
  await expect(save).toBeDisabled();
  state.priceOffline = false;
  await input.fill("12.75");
  await save.click();
  await expect(
    page.getByText("Sample product base price saved."),
  ).toBeVisible();
  expect(state.priceEdit).toEqual({ baseMinor: 1275, expectedBaseMinor: 1250 });
  expect(state.priceRequests).toBe(3);
});

test("System Health recovers from a dependency failure and stays out of Operations", async ({
  page,
}, info) => {
  const control = info.project.name === "control";
  const state = { account: control ? "superadmin" : "admin" };
  await mockApi(page, state);
  await page.goto("/health");
  if (!control) {
    await expect(
      page.getByRole("heading", { name: "Page not found", level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "System health" })).toHaveCount(
      0,
    );
    expect(state.healthReads ?? 0).toBe(0);
    return;
  }

  const metric = (label) =>
    page.getByText(label, { exact: true }).locator("..").locator("dd");
  const refresh = page.getByRole("button", { name: "Refresh workspace" });
  await expect(metric("Readiness")).toHaveText("Ready");
  await expect(metric("Database response")).toHaveText("7 ms");

  state.healthFailure = "database";
  await refresh.click();
  await expect(metric("API")).toHaveText("Responding");
  await expect(metric("Readiness")).toHaveText("Degraded");
  await expect(metric("PostgreSQL")).toHaveText("Unavailable");
  await expect(metric("Database response")).toHaveText("Unavailable");
  await expect(metric("Host disk pressure")).toHaveText("Not instrumented");

  state.healthFailure = "api";
  await refresh.click();
  await expect(
    page.getByRole("status").filter({ hasText: "temporarily unavailable" }),
  ).toBeVisible();
  await expect(metric("Readiness")).toHaveCount(0);
  state.healthFailure = null;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(metric("Readiness")).toHaveText("Ready");
  await expect(metric("Database response")).toHaveText("7 ms");
  expect(state.healthReads).toBe(4);
});

test("staff can find demo orders by reference, product and stage", async ({
  page,
}, info) => {
  const state = {
    account: info.project.name === "control" ? "superadmin" : "admin",
    demoOrders: [
      {
        id: "00000000-0000-0000-0000-000000000001",
        stage: "queued",
        product_name: "Sample tee",
        retailer: "Sample retailer",
        pickup_site: "Sample centre",
        quantity: 1,
      },
      {
        id: "00000000-0000-0000-0000-000000000002",
        stage: "packed",
        product_name: "Sample jacket",
        retailer: "Sample retailer",
        pickup_site: "Sample centre",
        quantity: 2,
      },
    ],
  };
  await mockApi(page, state);
  await page.addInitScript(
    (theme) => localStorage.setItem("shopsure-ui-theme", theme),
    info.project.name === "control" ? "dark" : "light",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo-orders");
  const search = page.getByRole("searchbox", {
    name: "Search visible demo orders",
  });
  const stage = page.getByRole("combobox", { name: "Demo order stage" });
  const queued = page.getByRole("button", {
    name: "Demo 00000001",
    exact: true,
  });
  const packed = page.getByRole("button", {
    name: "Demo 00000002",
    exact: true,
  });
  await expect(queued).toBeVisible();
  await expect(packed).toBeVisible();

  await search.fill(" SAMPLE TEE ");
  await expect(queued).toBeVisible();
  await expect(packed).toHaveCount(0);
  await stage.press("Enter");
  await page.getByRole("option", { name: "Packed", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No matching records" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(queued).toBeVisible();
  await expect(packed).toBeVisible();

  await search.fill("demo 00000002");
  await expect(queued).toHaveCount(0);
  await packed.click();
  await expect(
    page.getByRole("button", { name: "Mark ready for pickup" }),
  ).toBeVisible();
  const audit = await new AxeBuilder({ page })
    .include(
      'div:has(> label input[type="search"]):has(> div [role="combobox"])',
    )
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  if (process.env.SHOPSURE_CAPTURE_DASHBOARD) {
    await page.screenshot({
      path: info.outputPath("demo-order-filters.png"),
      animations: "disabled",
    });
  }
  expect(state.demoReads).toBe(1);
  expect(state.demoAction).toBeUndefined();
});

test("Control audit browser uses exact server filters and bigint page cursors", async ({
  page,
}, info) => {
  const control = info.project.name === "control";
  const subject = "00000000-0000-4000-8000-000000009999";
  const actor = "staff-fixture-actor";
  const state = {
    account: control ? "superadmin" : "admin",
    events: [
      {
        id: "9007199254741008",
        action: "demo_order_packed",
        subject_id: subject,
        actor_id: "other-fixture-actor",
        occurred_at: "2026-11-23T09:00:00Z",
      },
      ...Array.from({ length: 8 }, (_, index) => ({
        id: String(9007199254741007n - BigInt(index)),
        action: "demo_order_packed",
        subject_id: subject,
        actor_id: actor,
        occurred_at: "2026-11-23T08:00:00Z",
      })),
    ],
  };
  await mockApi(page, state);
  await page.addInitScript(() =>
    localStorage.setItem("shopsure-ui-theme", "dark"),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/audit");
  if (!control) {
    await expect(
      page.getByRole("heading", { name: "Page not found", level: 1 }),
    ).toBeVisible();
    expect(state.auditReads).toBeUndefined();
    return;
  }

  const action = page.getByLabel("Exact audit action");
  const apply = page.getByRole("button", { name: "Apply filters" });
  const next = page.getByRole("button", { name: "Next page" });
  const previous = page.getByRole("button", { name: "Previous page" });
  const articles = page.getByRole("article");
  await expect(articles).toHaveCount(6);
  expect(state.auditReads).toEqual([{ limit: "7" }]);
  await expect(
    page.getByText("other-fixture-actor", { exact: true }).last(),
  ).toBeVisible();

  await action.fill("INVALID ACTION");
  await apply.click();
  expect(state.auditReads).toHaveLength(1);
  await action.fill("demo_order_packed");
  await page.getByLabel("Exact subject reference").fill(subject);
  await page.getByLabel("Exact actor reference").fill(actor);
  await action.press("Enter");
  await expect(
    page.getByText("other-fixture-actor", { exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("From date (UTC)").fill("2026-11-24");
  await apply.click();
  const filters = {
    limit: "7",
    action: "demo_order_packed",
    subject,
    actor,
    since: "2026-11-24T00:00:00Z",
  };
  await expect.poll(() => state.auditReads.at(-1)).toEqual(filters);
  expect(state.auditReads.at(-1)).toEqual(filters);
  const audit = await new AxeBuilder({ page })
    .include('form:has(input[name="action"])')
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  if (process.env.SHOPSURE_CAPTURE_DASHBOARD) {
    await page.screenshot({
      path: info.outputPath("audit-filters.png"),
      animations: "disabled",
    });
  }

  await next.click();
  await expect(page.getByText("Page 2", { exact: true })).toBeVisible();
  await expect(articles).toHaveCount(2);
  await expect(next).toBeDisabled();
  expect(state.auditReads.at(-1)).toEqual({
    ...filters,
    before: "9007199254741002",
  });
  await previous.click();
  await expect(articles).toHaveCount(6);
  expect(state.auditReads.at(-1)).toEqual(filters);

  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(action).toHaveValue("");
  await expect(
    page.getByText("other-fixture-actor", { exact: true }).last(),
  ).toBeVisible();
  expect(state.auditReads.at(-1)).toEqual({ limit: "7" });
  await page.goto("/");
  await expect.poll(() => state.auditReads.at(-1)).toEqual({});
});

test("Control restores overview after a loaded role summary", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "control");
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await mockApi(page, { account: "superadmin" });
  await page.goto("/roles");
  await expect(
    page.getByRole("cell", { name: "3", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Platform Overview", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Security & access", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("recovers the password from the selected staff workspace", async ({
  page,
  baseURL,
}) => {
  const state = { calls: [], recovery: [] };
  await mockApi(page, state);
  await page.goto("/");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(
    page.getByRole("heading", { name: "Reset your password" }),
  ).toBeVisible();
  await expect(page.getByText(/^Sign in to /)).toHaveCount(0);
  await page.getByLabel("Work email").fill("mistyped@example.invalid");
  await page.getByRole("button", { name: "Send email code" }).click();
  await page.getByLabel("Six-digit code").fill("000000");
  await page.getByRole("button", { name: "Change work email" }).click();
  await page.getByLabel("Work email").fill("staff@example.invalid");
  await page.getByRole("button", { name: "Send email code" }).click();
  const code = page.getByLabel("Six-digit code");
  expect((await code.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await expect(code).toHaveValue("");
  await code.fill("000000");
  await page.getByRole("button", { name: "Send another code" }).click();
  await expect(code).toHaveValue("");
  await code.fill("032 519");
  await expect(code).toHaveValue("032519");
  await page.getByLabel("New password").fill("fixture-password-only");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(
    page.getByText("Password updated. Sign in with your new password."),
  ).toBeVisible();
  expect(state.recovery.map(({ path, origin }) => [path, origin])).toEqual([
    ["/api/auth/staff/email-recovery/request", baseURL],
    ["/api/auth/staff/email-recovery/request", baseURL],
    ["/api/auth/staff/email-recovery/request", baseURL],
    ["/api/auth/staff/email-recovery/confirm", baseURL],
  ]);
  expect(state.calls).toHaveLength(0);
});
