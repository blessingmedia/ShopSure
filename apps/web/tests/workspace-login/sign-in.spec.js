import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const workspaces = {
  operations: {
    title: "ShopSure Operations",
    description: "Sign in to coordinate orders, pickups and fulfilment.",
    role: "pickup_operator",
  },
  control: {
    title: "ShopSure Control",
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
        if (state.offline) return route.abort("internetdisconnected");
        if (state.forbidden) return reply(403, { error: "access_denied" });
        return state.account
          ? reply(200, { role: state.account })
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
        state.account = state.role;
        return reply(200, {});
      }
      if (path === "/api/auth/sign-out") {
        state.account = null;
        return reply(200, {});
      }
      return reply(200, []);
    },
  );
}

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
    page.getByRole("heading", { name: variant.title, level: 1 }),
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
    page.getByRole("heading", { name: variant.title }),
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
