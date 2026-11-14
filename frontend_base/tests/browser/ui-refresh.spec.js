import { test, expect } from "./fixtures/shared-demo.js";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const output = "docs/verification/ui-refresh";
test.use({ actionTimeout: 15000 });
async function admin(page) {
  await page.goto("/?operationsLogin=1");
  const pending = page.waitForEvent("popup");
  await page.getByRole("button", { name: /Platform Operations/ }).click();
  const ops = await pending;
  await expect(
    ops.getByRole("heading", { name: "Operations overview", exact: true }),
  ).toBeVisible();
  return ops;
}
async function auth(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Log in / Sign up", exact: false })
    .click();
  await expect(page.locator(".ss-auth")).toBeVisible();
}
test("short desktop sidebar scrolls, keeps profile/settings reachable, collapses, and persists both themes", async ({
  page,
}) => {
  test.setTimeout(90000);
  await fs.mkdir(output, { recursive: true });
  const ops = await admin(page);
  for (const [width, height] of [
    [1024, 480],
    [1280, 600],
    [1440, 900],
  ]) {
    await ops.setViewportSize({ width, height });
    await expect(ops.locator(".op-logo")).not.toContainText("Operations");
    const footer = await ops.locator(".op-sidebar-bottom").boundingBox();
    expect(footer.y + footer.height).toBeLessThanOrEqual(height + 1);
    const nav = ops.getByRole("navigation", {
      name: "Operations navigation",
      exact: true,
    });
    if (height === 480)
      expect(await nav.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(
        true,
      );
    await nav
      .getByRole("link", { name: "Reports", exact: true })
      .scrollIntoViewIfNeeded();
    await nav.getByRole("link", { name: "Reports", exact: true }).click();
    await expect(
      ops.getByRole("heading", { name: "Operations reports", exact: true }),
    ).toBeVisible();
    await ops.goto("/operations");
    await expect(ops.locator(".op-main")).toBeVisible();
    await ops.screenshot({
      path: `${output}/operations-light-${width}x${height}.png`,
      animations: "disabled",
    });
  }
  await ops
    .getByRole("button", { name: "Collapse navigation", exact: true })
    .click();
  await expect(ops.locator(".op-sidebar")).toHaveClass(/is-collapsed/);
  await ops
    .getByRole("button", { name: "Expand navigation", exact: true })
    .click();
  await ops.getByRole("button", { name: "Switch to dark mode" }).click();
  await ops.reload();
  await expect(ops.locator("html")).toHaveClass(/dark/);
  await ops.screenshot({
    path: `${output}/operations-dark-1440.png`,
    animations: "disabled",
  });
  for (const theme of ["dark", "light"]) {
    if (theme === "light")
      await ops.getByRole("button", { name: "Switch to light mode" }).click();
    for (const area of [
      "",
      "orders",
      "retailers",
      "shipments",
      "centres",
      "invitations",
      "support",
      "reports",
      "settings",
    ]) {
      await ops.goto(`/operations${area ? "/" + area : ""}`);
      await expect(ops.locator(".op-main")).toBeVisible();
      expect(
        await ops
          .locator(".op-workspace")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      ).toBe(true);
    }
    const axe = await new AxeBuilder({ page: ops })
      .include(".op-app")
      .analyze();
    await fs.writeFile(
      `${output}/axe-operations-${theme}.json`,
      JSON.stringify(
        axe.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
        null,
        2,
      ),
    );
    expect(axe.violations.map((v) => v.id)).toEqual([]);
  }
});
test("customer auth works on desktop/mobile and signup reaches shared Admin analytics without storing contact details", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  await fs.mkdir(output, { recursive: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await auth(page);
    for (const theme of ["light", "dark"]) {
      const dark = await page.locator("html").getAttribute("class");
      if ((theme === "dark") !== !!dark?.includes("dark"))
        await page.getByRole("button", { name: /Switch to .* mode/ }).click();
      expect(
        await page
          .locator(".ss-auth")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      ).toBe(true);
      await page.screenshot({
        path: `${output}/auth-${theme}-${width}.png`,
        animations: "disabled",
      });
    }
  }
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("status")).toContainText("not connected");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("valid email");
  await page.getByRole("button", { name: "Sign Up", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Your name", exact: true })
    .fill("Fictional New Shopper");
  await page
    .getByRole("textbox", { name: "Email or phone number" })
    .fill("refresh-fixture@example.test");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("fictional-password");
  await page
    .getByRole("button", { name: "Create Account", exact: true })
    .click();
  await expect(
    page.getByText("Fictional New Shopper", { exact: true }),
  ).toBeVisible();
  const entry = await context.newPage(),
    ops = await admin(entry);
  await ops.setViewportSize({ width: 1440, height: 900 });
  await ops.goto("/operations/reports?category=customers");
  await expect(
    ops.getByRole("heading", { name: "Retention, with context", exact: true }),
  ).toBeVisible();
  await expect(
    ops.locator(".op-metric").filter({ hasText: "Customer signups" }),
  ).toContainText("1");
  await expect(
    ops.locator(".op-metric").filter({ hasText: "Net revenue" }),
  ).toContainText("—");
  await ops.screenshot({
    path: `${output}/customer-revenue-dark.png`,
    animations: "disabled",
  });
  const activity = await ops.evaluate(async () => {
    const { readStudioSnapshot } = await import("/src/studio/persistence.js");
    const state = await readStudioSnapshot();
    return JSON.stringify(state.customerActivity);
  });
  expect(activity).not.toContain("refresh-fixture@example.test");
  expect(activity).not.toContain("fictional-password");
  expect(errors).toEqual([]);
});
