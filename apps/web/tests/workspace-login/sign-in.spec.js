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
      const path = new URL(request.url()).pathname;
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
          ? reply(200, { role: account })
          : reply(401, { error: "unauthenticated" });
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
      if (path === "/api/orders") return reply(200, state.orders ?? []);
      if (path === "/api/admin/audit") return reply(200, state.events ?? []);
      if (path === "/api/admin/retailers")
        return reply(200, [{ id: "fixture-retailer", display_name: state.retailerName ?? "Sample | Fixture retailer", pickup_site: "Fixture centre", name_editable: true }]);
      if (path === "/api/admin/retailers/fixture-retailer/name") {
        state.rename = request.postDataJSON();
        state.retailerName = `Sample | ${state.rename.name}`;
        return reply(200, { id: "fixture-retailer", display_name: state.retailerName });
      }
      if (path === "/api/admin/pickup-sites")
        return reply(200, [{ id: "fixture-centre", name: "Fixture centre" }]);
      if (path === "/api/admin/demo-orders") return reply(200, [{
        id: "fixture-order", stage: state.demoStage ?? "queued", product_name: "Sample tee",
        retailer: "Sample retailer", pickup_site: "Sample centre", quantity: 1, size: "M",
      }]);
      if (path === "/api/admin/demo-orders/fixture-order/stage") {
        state.demoAction = request.postDataJSON().action;
        state.demoStage = state.demoAction === "pack" ? "packed" : "ready_for_pickup";
        return reply(200, { id: "fixture-order", stage: state.demoStage });
      }
      if (path === "/api/admin/demo-pickup-operator") {
        state.provisioned = Object.keys(request.postDataJSON()).join(",");
        return reply(201, { role: "pickup_operator" });
      }
      if (path === "/api/pickup/demo-orders") return reply(200, [{
        id: "fixture-order", stage: state.pickupStage ?? "ready_for_pickup", product_name: "Sample tee",
        retailer: "Sample retailer", pickup_site: "Sample centre", quantity: 1, size: "M",
      }]);
      if (path === "/api/pickup/demo-orders/fixture-order/collect") {
        state.collection = request.postDataJSON().code;
        state.pickupStage = "collected";
        return reply(200, { id: "fixture-order", stage: "collected" });
      }
      if (path === "/api/admin/demo-orders/fixture-order/collection-code")
        return reply(200, { code: `2000000000.${"A".repeat(32)}` });
      if (path === "/api/admin/sample-catalogue/retailers")
        return reply(200, [{ id: "fixture-retailer", display_name: "Sample | Fixture retailer" }]);
      if (path === "/api/admin/sample-catalogue") {
        if (request.method() === "POST") {
          state.productInput = request.postDataJSON();
          state.product = {
            id: state.productInput.id, name: `Sample | ${state.productInput.name}`, retailer: "Fixture retailer",
            requires_size: state.productInput.requiresSize, sample_created: true,
            base_minor: state.productInput.baseMinor, markup_minor: 0, variants: [],
          };
          return reply(201, { id: state.product.id });
        }
        return reply(200, [
          ...(state.product ? [state.product] : []),
          {
            id: "fixture-product", name: "Sample tee", retailer: "Sample retailer",
            base_minor: state.baseMinor ?? 1000, markup_minor: 200, variants: [{ id: "fixture-variant", size: "M", stock: 2 }],
          },
        ]);
      }
      if (state.product && path === `/api/admin/sample-catalogue/${state.product.id}/name`) {
        state.product.name = `Sample | ${request.postDataJSON().name}`;
        return reply(200, { id: state.product.id, name: state.product.name });
      }
      if (state.product && path.startsWith(`/api/admin/sample-catalogue/${state.product.id}/variants/`)) {
        const id = path.split("/").at(-1);
        const body = request.postDataJSON();
        state.variantInput = body;
        state.product.variants = [{
          id, sku: body.sku, colour: body.colour, option_size: body.size, size: `${body.size} / ${body.colour}`,
          revision: (body.expectedRevision ?? 0) + 1, stock: 0, base_minor: body.baseMinor,
        }];
        return reply(200, { id });
      }
      if (state.product && path === `/api/admin/sample-catalogue/${state.product.id}/archive`) {
        const { id } = state.product;
        state.product = null;
        return reply(200, { id });
      }
      if (path === "/api/admin/sample-catalogue/fixture-product/base-price") {
        state.priceEdit = request.postDataJSON();
        state.baseMinor = state.priceEdit.baseMinor;
        return reply(200,{id:"fixture-product",base_minor:state.baseMinor});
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
      name: info.project.name === "control" ? "Configuration" : "Orders",
      exact: true,
    });
    await link.hover();
    const colorPair = await link.evaluate((element) => {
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
    expect(colorPair).toBeGreaterThan(4.5);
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

test("sample catalogue forms create, edit a variant, and archive a product", async ({ page }, info) => {
  const state = { account: info.project.name === "control" ? "superadmin" : "admin" };
  await mockApi(page, state);
  await page.goto("/");
  await page.getByRole("link", { name: "Sample catalogue", exact: true }).click();
  await page.getByRole("button", { name: "New sample product" }).click();
  await page.getByRole("combobox", { name: "Sample retailer" }).click();
  await page.getByRole("option", { name: "Sample | Fixture retailer" }).click();
  await page.getByLabel("Product name", { exact: true }).fill("Travel jacket");
  await page.getByLabel("Base price (USD)", { exact: true }).fill("22.50");
  await page.getByRole("checkbox", { name: "Product variants require a size" }).check();
  await page.getByRole("button", { name: "Create sample product" }).click();
  await expect(page.getByText("Sample product created.")).toBeVisible();
  expect(state.productInput).toMatchObject({ retailerId: "fixture-retailer", requiresSize: true, baseMinor: 2250 });

  await page.getByLabel("Product name", { exact: true }).fill("Travel shell");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("button", { name: "Sample | Travel shell" })).toBeVisible();
  await page.getByLabel("SKU", { exact: true }).fill("SHELL-M-OLIVE");
  await page.getByLabel("Size", { exact: true }).fill("M");
  await page.getByLabel("Colour", { exact: true }).fill("Olive");
  await page.getByRole("button", { name: "Add variant" }).click();
  await expect(page.getByText("Sample variant saved.")).toBeVisible();
  expect(state.variantInput).toMatchObject({ sku: "SHELL-M-OLIVE", size: "M", colour: "Olive", expectedRevision: null });
  await page.reload();
  await page.getByRole("button", { name: "Sample | Travel shell" }).click();
  await page.getByRole("combobox", { name: "Variant", exact: true }).click();
  await page.getByRole("option", { name: /SHELL-M-OLIVE/ }).click();
  await page.getByLabel("Variant base price (USD, optional)").fill("25.00");
  await page.getByRole("button", { name: "Save variant" }).click();
  await expect(page.getByText("Sample variant saved.")).toBeVisible();
  expect(state.variantInput).toMatchObject({ baseMinor: 2500, expectedRevision: 1 });
  await page.getByRole("button", { name: "Archive sample product" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Archive product", exact: true }).click();
  await expect(page.getByText("Sample product archived.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sample | Travel shell" })).toHaveCount(0);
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
    expect(state.fulfillment).toEqual({ action: "ready" });
    await expect(nav.getByRole("link", { name: "Retailers", exact: true })).toHaveCount(0);
    await nav.getByRole("link", { name: "Demo orders", exact: true }).click();
    await page.getByRole("button", { name: /Demo RE-ORDER/i }).click();
    const fixtureCode = `2000000000.${"A".repeat(32)}`;
    await page.getByLabel("Demo collection code", { exact: true }).fill(fixtureCode);
    await page.getByRole("button", { name: "Collect demo order", exact: true }).click();
    await expect(page.getByText("Demo order updated: Collected.", { exact: true })).toBeVisible();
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
    page.getByRole("cell", { name: control ? "3" : "Sample | Fixture retailer", exact: true }),
  ).toBeVisible();
  if (control) {
    await page.getByLabel("New operator password", { exact: true }).fill(`test-only-${Date.now()}`);
    await page.getByRole("button", { name: "Create pickup operator", exact: true }).click();
    await expect(page.getByText("The Avondale demo pickup operator is ready to sign in.", { exact: true })).toBeVisible();
    expect(state.provisioned).toBe("password");
    await nav.getByRole("link", { name: "Retailers", exact: true }).click();
  }
  await page.getByRole("button", { name: "Sample | Fixture retailer", exact: true }).click();
  await page.getByLabel("Sample retailer name").fill("Updated fixture retailer");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByText("Retailer name saved: Sample | Updated fixture retailer", { exact: true })).toBeVisible();
  expect(state.rename).toEqual({ expectedName: "Sample | Fixture retailer", name: "Updated fixture retailer" });
  await nav.getByRole("link", { name: "Demo orders", exact: true }).click();
  await page.getByRole("button", { name: /Demo RE-ORDER/i }).click();
  await page.getByRole("button", { name: "Mark packed", exact: true }).click();
  await expect(page.getByText("Demo order updated: Packed.", { exact: true })).toBeVisible();
  expect(state.demoAction).toBe("pack");
  if (control) {
    await page.getByRole("button", { name: "Mark ready for pickup", exact: true }).click();
    await page.getByRole("button", { name: "Generate demo collection code", exact: true }).click();
    await expect(page.getByLabel("Demo collection code (valid for five minutes)")).toHaveValue(`2000000000.${"A".repeat(32)}`);
  }
  await nav.getByRole("link", { name:"Sample catalogue",exact:true }).click();
  await page.getByRole("button",{name:"Sample tee",exact:true}).click();
  await page.getByLabel("Base price (USD)",{exact:true}).fill("12.50");
  await page.getByRole("button",{name:"Save base price",exact:true}).click();
  await expect(page.getByText("Sample product base price saved.",{exact:true})).toBeVisible();
  expect(state.priceEdit).toEqual({baseMinor:1250,expectedBaseMinor:1000});
  if (!control) {
    await nav.getByRole("link", { name: "Pickup Centres", exact: true }).click();
    await expect(page.getByRole("cell", { name: "Fixture centre", exact: true })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Invitations", exact: true })).toHaveCount(0);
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
