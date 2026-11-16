import { test, expect } from "./fixtures/shared-demo.js";
import fs from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
const audit = process.env.COLLECT_EMPLOYEE_AUDIT === "1",
  dir = `docs/verification/collect-employee/${audit ? "before" : "after"}`;
async function login(page, name) {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: true })
    .click();
  await page.getByRole("button", { name: new RegExp(name) }).click();
}
test.beforeEach(async ({ page }) => {
  page.__employeeErrors = [];
  page.on("pageerror", (e) => page.__employeeErrors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") page.__employeeErrors.push(m.text());
  });
});
test.afterEach(async ({ page }) => {
  expect(page.__employeeErrors).toEqual([]);
});
async function capture(page, name) {
  await fs.mkdir(dir, { recursive: true });
  for (const [width, height] of [
    [360, 800],
    [375, 667],
    [390, 844],
    [412, 915],
  ]) {
    await page.setViewportSize({ width, height });
    if (!audit) {
      expect(
        await page
          .locator("main")
          .first()
          .evaluate((e) => e.scrollWidth <= e.clientWidth),
      ).toBe(true);
      for (const metric of await page.locator(".dashboard-metric").all()) {
        expect(
          await metric.evaluate((e) => e.scrollWidth <= e.clientWidth),
        ).toBe(true);
      }
    }
    await page.screenshot({
      path: `${dir}/${name}-${width}.png`,
      scale: "css",
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}
async function collectTab(page, name) {
  await page
    .getByRole("navigation", { name: "Collect navigation" })
    .getByRole("button", { name, exact: true })
    .click();
}
test("Collect dashboard metrics and notification drawer", async ({ page }) => {
  await login(page, "Collect Operator");
  await expect(
    page.getByRole("heading", { name: "ShopSure Collect", exact: true }),
  ).toBeVisible();
  await capture(page, "collect-dashboard");
  await page
    .getByRole("button", {
      name: audit ? "Expected parcel notifications" : "Notifications",
      exact: true,
    })
    .click();
  const drawer = page.getByRole("dialog", {
    name: "Notifications",
    exact: true,
  });
  await expect(drawer).toBeVisible();
  if (audit) return;
  await expect(
    page.getByRole("heading", { name: "ShopSure Collect", exact: true }),
  ).toBeVisible();
  await expect(
    drawer.getByText("Incoming parcel", { exact: true }),
  ).toHaveCount(2);
  await capture(page, "notifications");
  expect(
    (
      await new AxeBuilder({ page })
        .include(".cl-notifications-sheet")
        .analyze()
    ).violations,
  ).toEqual([]);
  await drawer
    .getByRole("button", { name: "Mark all read", exact: true })
    .click();
  await expect(
    drawer.getByText("You are up to date", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Notifications", exact: true }),
  ).toBeFocused();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "ShopSure Collect", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".cl-alert-dot")).toHaveCount(0);
  await page.getByRole("button", { name: /8 Ready for collection/ }).click();
  await expect(page.getByRole("button", { name: /^Ready \(/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await collectTab(page, "Scan");
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Notifications", exact: true })
    .getByRole("button", { name: /Incoming parcel.*PKG-1043-A/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Parcel details", exact: true }),
  ).toBeVisible();
});
test("Courier dashboard metric review", async ({ page }) => {
  await login(page, "Tawanda Moyo");
  const load = page.getByRole("button", {
    name: "Load shared courier demo",
    exact: true,
  });
  if (await load.isVisible()) await load.click();
  await expect(page.locator(".c-metrics,.dashboard-metrics")).toBeVisible();
  await capture(page, "courier-tasks");
  if (!audit) {
    for (const tab of ["Route", "History"]) {
      await page
        .getByRole("navigation", { name: "Courier navigation" })
        .getByRole("button", { name: tab, exact: true })
        .click();
      await capture(page, `courier-${tab.toLowerCase()}`);
    }
    expect(
      (await new AxeBuilder({ page }).include(".courier-workspace").analyze())
        .violations,
    ).toEqual([]);
  }
});
test("Retailer dashboard metric review", async ({ page }) => {
  await login(page, "Boutique Operations");
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
  await capture(page, "studio-overview");
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Insights", exact: true })
    .click();
  await capture(page, "studio-insights");
  if (!audit)
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-workspace="studio"]')
          .analyze()
      ).violations,
    ).toEqual([]);
});

test("employee can edit personal profile while off duty, cancel safely and retain details after refresh", async ({
  page,
  context,
}) => {
  await login(page, "Collect Operator");
  await collectTab(page, "Profile");
  await capture(page, "employee-profile");
  await page.getByRole("switch", { name: "On duty", exact: true }).click();
  await expect(
    page.getByRole("switch", { name: "On duty", exact: true }),
  ).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Edit profile", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Full name", exact: true }),
  ).toHaveAttribute("aria-invalid", "true");
  await page
    .getByRole("textbox", { name: "Full name", exact: true })
    .fill("Rudo Ncube");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByLabel("Phone number").fill("+263 771 234 567");
  await page.getByLabel("Email address").fill("rudo@example.com");
  await page
    .getByLabel("Profile photo", { exact: true })
    .setInputFiles("public/assets/avatar.webp");
  await expect(page.locator(".cl-employee-photo img")).toBeVisible();
  await capture(page, "employee-edit");
  expect(
    (await new AxeBuilder({ page }).include(".collect-workspace").analyze())
      .violations,
  ).toEqual([]);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Full name", exact: true }),
  ).toHaveValue("Rudo Ncube");
  await expect(page.getByRole("alert")).toContainText("Reconnect");
  await context.setOffline(false);
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Rudo Ncube", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Rudo Ncube", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "On duty", exact: true }),
  ).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Full name", exact: true })
    .fill("Discard this change");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Rudo Ncube", exact: true }),
  ).toBeVisible();
  await capture(page, "employee-saved");
  await page.getByRole("switch", { name: "On duty", exact: true }).click();
  await expect(
    page.getByRole("switch", { name: "On duty", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
});

test("employee inbox has an honest empty state at another centre", async ({
  page,
}) => {
  await login(page, "Gweru Collection Team");
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .click();
  await expect(
    page
      .getByRole("dialog", { name: "Notifications", exact: true })
      .getByText("No notifications yet", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
});
