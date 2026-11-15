import { test, expect } from "./fixtures/shared-demo.js";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const output = "docs/verification/control";
test.use({ actionTimeout: 15000 });
test("configured categories, display currency and review target propagate to Customer, Studio and Operations", async ({
  page,
}) => {
  test.setTimeout(120000);
  const p = await openControl(page);
  await go(p, "configuration");
  await p
    .getByLabel("Default display currency", { exact: true })
    .selectOption("ZAR");
  await p.getByRole("checkbox", { name: "Vintage", exact: true }).check();
  await p
    .getByRole("button", { name: "Retailer onboarding", exact: true })
    .click();
  await p.getByLabel("Review target (hours)").fill("72");
  await p.getByRole("button", { name: "Review changes" }).click();
  await p.getByRole("button", { name: "Save configuration" }).click();
  await saved(p);
  const customer = await p.context().newPage();
  await customer.goto("/?controlLogin=1");
  await customer.getByRole("button", { name: /Tariro Demo/ }).click();
  await customer.getByRole("button", { name: "Shop", exact: true }).click();
  await expect(
    customer.getByRole("combobox", { name: "Display currency" }),
  ).toHaveValue("ZAR");
  await customer.getByRole("button", { name: "Category", exact: true }).click();
  await expect(
    customer.getByRole("button", { name: "Shop Vintage", exact: true }),
  ).toBeVisible();
  const staff = await p.context().newPage();
  await staff.goto("/?operationsLogin=1");
  const pending = staff.waitForEvent("popup");
  await staff.getByRole("button", { name: /Platform Operations/ }).click();
  const ops = await pending;
  await expect(ops.locator("h1")).toHaveText("Operations overview");
  await ops.goto("/operations/retailers");
  await expect(ops.getByText(/Review target: 72 hours/)).toBeVisible();
  const seller = await p.context().newPage();
  await seller.goto("/?controlLogin=1");
  await seller.getByRole("button", { name: /Boutique Operations/ }).click();
  await seller
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Products", exact: true })
    .click();
  await seller
    .getByRole("button", { name: "Add product", exact: true })
    .click();
  await seller.getByLabel("Category", { exact: true }).selectOption("Vintage");
  await expect(seller.getByLabel("Category", { exact: true })).toHaveValue(
    "Vintage",
  );
});
test("Control rejects unsigned sessions, handles unknown paths, protects the owner and expires sessions", async ({
  page,
}) => {
  await page.goto("/control");
  await expect(
    page.getByRole("heading", { name: "Sign in to Control" }),
  ).toBeVisible();
  const p = await openControl(page);
  await go(p, "unrecognized");
  await expect(p.locator("h1")).toHaveText("Page not found");
  await p.getByRole("button", { name: "Open platform overview" }).click();
  await expect(p.locator("h1")).toHaveText("Platform overview");
  await go(p, "administrators");
  await p
    .getByRole("button", {
      name: /Platform Oversight.*Provisioned demo profile/,
    })
    .click();
  await expect(
    p.getByRole("button", { name: "Suspend access" }),
  ).toBeDisabled();
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "shopsure-demo-v2-customer-session",
      JSON.stringify({
        id: "superadmin-demo",
        name: "Expiring Owner",
        role: "superadmin",
        expiresAt: Date.now() + 5000,
      }),
    ),
  );
  await page.goto("/control");
  await expect(
    page.getByRole("heading", { name: "Platform overview", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Access restricted", exact: true }),
  ).toBeVisible({ timeout: 10000 });
});
test("revoking a pickup operator in Control removes their existing Collect workspace access", async ({
  page,
}) => {
  test.setTimeout(90000);
  const p = await openControl(page);
  await page.goto("/?controlLogin=1");
  await page.getByRole("button", { name: /Collect Operator/ }).click();
  await expect(
    page.getByRole("heading", { name: "ShopSure Collect", exact: true }),
  ).toBeVisible();
  await go(p, "reviews");
  await p
    .getByRole("button", { name: "Start review", exact: true })
    .first()
    .click();
  await p
    .getByLabel("Staff account")
    .selectOption({ label: "Collect Operator · Pickup Centre" });
  await p.getByRole("button", { name: "Create review" }).click();
  await saved(p);
  await p.getByLabel("Review notes").fill("Fictional centre assignment ended");
  await p.getByRole("button", { name: "Revoke access", exact: true }).click();
  await p.getByRole("button", { name: "Record decision" }).click();
  await saved(p);
  await page.bringToFront();
  await expect(
    page.getByRole("heading", { name: "Access restricted", exact: true }),
  ).toBeVisible({ timeout: 15000 });
});
async function openControl(page) {
  await page.goto("/?controlLogin=1");
  const popup = page.waitForEvent("popup");
  await page.getByRole("button", { name: /Platform Oversight/ }).click();
  const control = await popup;
  await control.setViewportSize({ width: 1440, height: 900 });
  await expect(
    control.getByRole("heading", { name: "Platform overview", exact: true }),
  ).toBeVisible();
  return control;
}
async function go(p, route) {
  await p.goto(`/control${route ? "/" + route : ""}`);
  await expect(p.locator(".ct-content")).toBeVisible();
}
async function saved(p) {
  await expect(
    p.getByRole("status").filter({ hasText: "Saved." }),
  ).toBeVisible();
}
test("Control opens separately, all eight screens render across devices/themes, navigation/search and axe", async ({
  page,
}) => {
  test.setTimeout(300000);
  await fs.mkdir(output, { recursive: true });
  const p = await openControl(page),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    for (const theme of ["light", "dark"]) {
      if (
        !!(await p.locator("html").getAttribute("class"))?.includes("dark") !==
        (theme === "dark")
      )
        await p.getByRole("button", { name: /Switch to .* mode/ }).click();
      for (const route of [
        "",
        "administrators",
        "roles",
        "configuration",
        "audit",
        "health",
        "reviews",
        "settings",
      ]) {
        await go(p, route);
        await expect(p.locator("h1")).not.toHaveText("");
        expect(
          await p
            .locator(".ct-workspace")
            .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
          `${route} overflow ${width} ${theme}`,
        ).toBe(true);
        await p.screenshot({
          path: `${output}/${route || "overview"}-${theme}-${width}.png`,
          animations: "disabled",
        });
        const axe = await new AxeBuilder({ page: p })
          .include(".ct-app")
          .analyze();
        expect(
          axe.violations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((n) => n.target),
          })),
          `${route} ${theme} ${width}`,
        ).toEqual([]);
      }
    }
  }
  await go(p, "administrators");
  await p
    .getByRole("button", {
      name: /Platform Oversight.*Provisioned demo profile/,
    })
    .click();
  await expect(
    p.getByRole("dialog", { name: "Platform Oversight", exact: true }),
  ).toBeVisible();
  await p.screenshot({
    path: `${output}/mobile-selected-administrator.png`,
    animations: "disabled",
  });
  const detailAudit = await new AxeBuilder({ page: p })
    .include("[role=dialog]")
    .analyze();
  expect(detailAudit.violations.map((v) => v.id)).toEqual([]);
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await p
    .getByRole("button", { name: "Invite administrator", exact: true })
    .first()
    .click();
  await expect(
    p.getByRole("dialog", { name: "Invite administrator", exact: true }),
  ).toBeVisible();
  await p.screenshot({
    path: `${output}/mobile-administrator-invitation.png`,
    animations: "disabled",
  });
  await p.getByRole("button", { name: "Cancel", exact: true }).click();
  await p.setViewportSize({ width: 768, height: 1024 });
  await p
    .getByRole("button", { name: "Expand navigation", exact: true })
    .click();
  await expect(p.locator(".ct-sidebar")).toHaveCSS("width", "232px");
  await p.screenshot({
    path: `${output}/tablet-expanded-navigation.png`,
    animations: "disabled",
  });
  await p
    .getByRole("button", { name: "Collapse navigation", exact: true })
    .click();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("button", { name: "Open navigation" }).click();
  await expect(
    p.getByRole("dialog", { name: "Control navigation" }),
  ).toBeVisible();
  await p.screenshot({
    path: `${output}/mobile-navigation.png`,
    animations: "disabled",
  });
  await p
    .getByRole("navigation", { name: "Mobile Control navigation" })
    .getByRole("link", { name: "Audit Logs" })
    .click();
  await expect(p.locator("h1")).toHaveText("Audit logs");
  await p.keyboard.press("Control+k");
  await p
    .getByRole("textbox", { name: "Search platform records" })
    .fill("Administrators");
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Administrators Workspace page" })
    .click();
  await expect(p.locator("h1")).toHaveText("Administrators");
  await p.setViewportSize({ width: 1024, height: 480 });
  await go(p, "");
  expect(
    await p
      .getByRole("navigation", { name: "Control navigation", exact: true })
      .evaluate((e) => e.scrollHeight > e.clientHeight),
  ).toBe(true);
  await p
    .getByRole("navigation", { name: "Control navigation", exact: true })
    .getByRole("link", { name: "Access Reviews" })
    .scrollIntoViewIfNeeded();
  const footer = await p.locator(".ct-sidebar-bottom").boundingBox();
  expect(footer.y + footer.height).toBeLessThanOrEqual(481);
  await p.setViewportSize({ width: 1440, height: 900 });
  if (
    await p
      .locator(".ct-app")
      .evaluate((e) => e.classList.contains("ct-collapsed"))
  )
    await p
      .getByRole("button", { name: "Expand navigation", exact: true })
      .click();
  await p.getByRole("button", { name: "Collapse navigation" }).click();
  await expect(p.locator(".ct-app")).toHaveClass(/ct-collapsed/);
  await p.getByRole("button", { name: "Expand navigation" }).click();
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.evaluate(() => (document.documentElement.style.fontSize = "20px"));
  await p.setViewportSize({ width: 768, height: 900 });
  await go(p, "roles");
  expect(
    await p
      .locator(".ct-workspace")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("administrator invite, demo acceptance, suspension/reactivation and reviewed role change affect live Operations", async ({
  page,
}) => {
  test.setTimeout(150000);
  const p = await openControl(page);
  await go(p, "administrators");
  await p
    .getByRole("button", { name: "Invite administrator", exact: true })
    .first()
    .click();
  await p
    .getByRole("textbox", { name: "Full name" })
    .fill("Fictional Control Admin");
  await p
    .getByRole("textbox", { name: "Work email" })
    .fill("control-admin@example.test");
  await p.getByRole("button", { name: "Create demo invitation" }).click();
  await saved(p);
  await expect(
    p.getByText("Fictional Control Admin", { exact: true }),
  ).toBeVisible();
  await p.getByRole("button", { name: "Demo acceptance" }).click();
  await p.getByRole("button", { name: "Accept demo invitation" }).click();
  await saved(p);
  await page.reload();
  await expect(
    page.getByRole("button", { name: /Fictional Control Admin/ }),
  ).toBeVisible();
  const popup = page.waitForEvent("popup");
  await page.getByRole("button", { name: /Fictional Control Admin/ }).click();
  const ops = await popup;
  await expect(
    ops.getByRole("heading", { name: "Operations overview", exact: true }),
  ).toBeVisible();
  // The new account can perform authorized Operations actions, not only view a page.
  await ops.goto("/operations/reports");
  const operationsExport = ops.waitForEvent("download");
  await ops.getByRole("button", { name: "Export report", exact: true }).click();
  expect((await operationsExport).suggestedFilename()).toContain(".csv");
  await ops.goto("/control");
  await expect(
    ops.getByRole("heading", { name: "Access restricted" }),
  ).toBeVisible();
  await ops.goto("/operations");
  await p.bringToFront();
  await go(p, "administrators");
  await p
    .getByRole("button", {
      name: /Fictional Control Admin.*Provisioned|Fictional Control Admin.*control-admin/,
    })
    .click();
  await p.getByRole("button", { name: "Suspend access" }).click();
  await p
    .getByRole("textbox", { name: "Reason", exact: true })
    .fill("Fictional review test");
  await p.screenshot({
    path: `${output}/suspension-confirmation.png`,
    animations: "disabled",
  });
  await p.getByRole("button", { name: "Confirm change" }).click();
  await saved(p);
  await ops.bringToFront();
  await expect(
    ops.getByRole("heading", { name: "Access restricted" }),
  ).toBeVisible({ timeout: 15000 });
  await p.bringToFront();
  await p.getByRole("button", { name: "Reactivate access" }).click();
  await p
    .getByRole("textbox", { name: "Reason", exact: true })
    .fill("Review completed");
  await p.getByRole("button", { name: "Confirm change" }).click();
  await saved(p);
  await ops.bringToFront();
  await expect(
    ops.getByRole("heading", { name: "Operations overview", exact: true }),
  ).toBeVisible({ timeout: 15000 });
  await p.bringToFront();
  await go(p, "roles");
  await p
    .getByRole("button", { name: "Request role change", exact: true })
    .first()
    .click();
  await p
    .getByLabel("Account", { exact: true })
    .selectOption({ label: "Fictional Control Admin · Admin" });
  await p
    .getByLabel("Reason", { exact: true })
    .fill("Second trusted demo owner");
  await p.getByRole("button", { name: "Submit for review" }).click();
  await saved(p);
  await p.getByRole("button", { name: "Review request", exact: true }).click();
  await p.screenshot({
    path: `${output}/role-change-review.png`,
    animations: "disabled",
  });
  await p.getByRole("button", { name: "Approve role change" }).click();
  await saved(p);
  await ops.bringToFront();
  await expect(
    ops.getByRole("heading", { name: "Access restricted" }),
  ).toBeVisible({ timeout: 15000 });
  await p.bringToFront();
  await go(p, "audit");
  await p
    .getByRole("searchbox", { name: "Search audit logs" })
    .fill("decide-role");
  await expect(p.getByRole("heading", { name: "Event details" })).toBeVisible();
  await p.getByLabel("Event type", { exact: true }).selectOption("decide-role");
  await p.getByText("Previous state", { exact: true }).click();
  await p.getByText("New state", { exact: true }).click();
  await p.screenshot({
    path: `${output}/audit-selected-record.png`,
    animations: "disabled",
  });
  const download = p.waitForEvent("download");
  await p.getByRole("button", { name: "Export logs" }).click();
  const file = await download;
  const contents = await fs.readFile(await file.path(), "utf8");
  expect(contents).toContain("decide-role");
  expect(contents).not.toContain("password");
  await p.getByRole("button", { name: "Open related record" }).click();
  await expect(p.locator("h1")).toHaveText("Roles & permissions");
});
test("configuration propagates, reviews record decisions, monitoring is honest and personal settings persist", async ({
  page,
}) => {
  test.setTimeout(150000);
  const p = await openControl(page);
  await go(p, "configuration");
  await p
    .getByLabel("Marketplace status", { exact: true })
    .selectOption("Paused");
  await p.getByRole("button", { name: "Review changes" }).click();
  await p.getByRole("button", { name: "Save configuration" }).click();
  await saved(p);
  await p.reload();
  await expect(p.getByLabel("Marketplace status", { exact: true })).toHaveValue(
    "Paused",
  );
  const customer = await p.context().newPage();
  await customer.goto("/?controlLogin=1");
  await customer.getByRole("button", { name: /Tariro Demo/ }).click();
  await customer.getByRole("button", { name: "Shop", exact: true }).click();
  await customer
    .getByRole("button", {
      name: "Add Emerald Tailored Blazer to cart",
      exact: true,
    })
    .click();
  const fit = customer.getByRole("dialog", { name: "Choose your fit" });
  await fit.getByRole("button", { name: "M", exact: true }).click();
  await fit.getByRole("button", { name: "Confirm variant" }).click();
  await customer.getByRole("button", { name: "Cart", exact: true }).click();
  await customer.getByRole("button", { name: "Continue to Checkout" }).click();
  await expect(
    customer.getByText(
      "The marketplace is paused. Please return when ordering reopens.",
      { exact: true },
    ),
  ).toBeVisible();
  await go(p, "configuration");
  await p
    .getByRole("button", { name: "Retailer onboarding", exact: true })
    .click();
  await p.getByLabel("Review target (hours)").fill("72");
  await p.getByLabel("Minimum retailer age").fill("17");
  await p.getByRole("button", { name: "Review changes" }).click();
  await p.getByRole("button", { name: "Save configuration" }).click();
  await expect(p.getByRole("alert").first()).toContainText("18–100");
  await p.screenshot({
    path: `${output}/configuration-validation.png`,
    animations: "disabled",
  });
  await p.getByRole("button", { name: "Cancel", exact: true }).click();
  await p.getByLabel("Minimum retailer age").fill("21");
  await p.getByRole("button", { name: "Review changes" }).click();
  await p.getByRole("button", { name: "Save configuration" }).click();
  await saved(p);
  await go(p, "reviews");
  await p
    .getByRole("button", { name: "Start review", exact: true })
    .first()
    .click();
  await p
    .getByLabel("Staff account")
    .selectOption({ label: "Platform Operations · Admin" });
  await p.getByRole("button", { name: "Create review" }).click();
  await saved(p);
  await p
    .getByLabel("Review notes")
    .fill("Confirm this fictional operations scope");
  await p.getByRole("button", { name: "Request change", exact: true }).click();
  await p.getByRole("button", { name: "Record decision" }).click();
  await saved(p);
  await expect(p.getByRole("button", { name: "Resolve change" })).toBeVisible();
  await p.screenshot({
    path: `${output}/access-review-selected.png`,
    animations: "disabled",
  });
  await p.getByLabel("Review notes").fill("Scope verified and change resolved");
  await p.getByRole("button", { name: "Resolve change" }).click();
  await p.getByRole("button", { name: "Record decision" }).click();
  await saved(p);
  await expect(
    p
      .locator("[data-slot=badge]")
      .filter({ hasText: /^Resolved$/ })
      .first(),
  ).toBeVisible();
  await go(p, "health");
  await expect(
    p.getByText("Monitoring not connected", { exact: true }).first(),
  ).toBeVisible();
  await p.getByRole("checkbox", { name: "Demo fixture mode" }).check();
  await expect(
    p.getByText("Demo notification delivery delayed", { exact: true }).first(),
  ).toBeVisible();
  await p
    .getByRole("button", { name: /Demo notification delivery delayed/ })
    .first()
    .click();
  await expect(p.getByRole("dialog")).toContainText(
    "Demonstration incident only",
  );
  await p.screenshot({
    path: `${output}/health-demo-incident.png`,
    animations: "disabled",
  });
  await p.getByRole("button", { name: "Close incident" }).click();
  await p.getByRole("button", { name: "Refresh monitoring" }).click();
  await p.getByRole("checkbox", { name: "Demo fixture mode" }).uncheck();
  await expect(
    p.getByText("Monitoring not connected", { exact: true }).first(),
  ).toBeVisible();
  await go(p, "settings");
  await p.getByRole("button", { name: "Dark", exact: true }).click();
  await p
    .getByRole("textbox", { name: "Display name" })
    .fill("Fictional Platform Owner");
  await p.getByRole("button", { name: "Save preferences" }).click();
  await saved(p);
  await p.reload();
  await expect(p.locator("html")).toHaveClass(/dark/);
  await expect(p.getByRole("textbox", { name: "Display name" })).toHaveValue(
    "Fictional Platform Owner",
  );
  await p.getByRole("button", { name: "System", exact: true }).click();
  await p.getByRole("button", { name: "Save preferences" }).click();
  await saved(p);
  await p.emulateMedia({ colorScheme: "dark" });
  await expect(p.locator("html")).toHaveClass(/dark/);
  await p.emulateMedia({ colorScheme: "light" });
  await expect(p.locator("html")).not.toHaveClass(/dark/);
  await p.getByRole("button", { name: "Sign out of demo" }).click();
  await expect(
    p.getByRole("heading", { name: "Sign in to Control" }),
  ).toBeVisible();
});
