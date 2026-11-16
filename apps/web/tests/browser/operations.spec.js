import { test, expect } from "./fixtures/shared-demo.js";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const output = "docs/verification/operations";
test.use({ actionTimeout: 15000, navigationTimeout: 20000 });
async function admin(page) {
  await page.goto("/?operationsLogin=1");
  const popup = page.waitForEvent("popup");
  await page.getByRole("button", { name: /Platform Operations/ }).click();
  const ops = await popup;
  await expect(
    ops.getByRole("heading", { name: "Operations overview", exact: true }),
  ).toBeVisible();
  return ops;
}
async function navigate(page, area) {
  await page.goto(`/operations${area ? "/" + area : ""}`);
  await expect(page.locator(".op-main")).toBeVisible();
}
test("Admin opens a dedicated tab; all nine screens, keyboard search, preferences, viewports and sign-out", async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors = [];
  const ops = await admin(page);
  ops.on("pageerror", (e) => errors.push(e.message));
  await fs.mkdir(output, { recursive: true });
  await ops.setViewportSize({ width: 1440, height: 900 });
  await ops.screenshot({ path: `${output}/overview-desktop.png` });
  await expect(page.locator(".phone-viewport")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Me", exact: true }),
  ).toBeVisible();
  const tabsBefore = ops.context().pages().length;
  for (const area of [
    "orders",
    "retailers",
    "shipments",
    "centres",
    "invitations",
    "support",
    "reports",
    "settings",
    "",
  ]) {
    const link = ops
      .getByRole("navigation", { name: "Operations navigation", exact: true })
      .getByRole("link", {
        name:
          area === "centres"
            ? "Pickup Centres"
            : area
              ? area[0].toUpperCase() + area.slice(1)
              : "Overview",
        exact: true,
      });
    if (area === "settings")
      await ops.getByRole("link", { name: "Settings", exact: true }).click();
    else await link.click();
    await expect(ops.locator(".op-main")).toBeVisible();
    expect(ops.context().pages().length).toBe(tabsBefore);
  }
  await ops.keyboard.press("Control+k");
  await ops
    .getByRole("combobox", { name: "Search all Operations records" })
    .fill("Kadoma");
  await ops.keyboard.press("Enter");
  await expect(
    ops.getByRole("dialog", { name: "Kadoma Collection Centre", exact: true }),
  ).toBeVisible();
  await ops.keyboard.press("Escape");
  await navigate(ops, "settings");
  await ops.getByLabel("Display name").fill("Pilot Operations");
  await ops.getByRole("button", { name: "Save preferences" }).click();
  await expect(ops.getByRole("status")).toContainText("preferences saved");
  await ops.reload();
  await expect(ops.getByLabel("Display name")).toHaveValue("Pilot Operations");
  for (const [width, height] of [
    [320, 720],
    [360, 800],
    [375, 667],
    [390, 844],
    [412, 915],
    [768, 1024],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ]) {
    await ops.setViewportSize({ width, height });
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
      await navigate(ops, area);
      const overflow = await ops
        .locator(".op-workspace")
        .evaluate((e) => ({ scroll: e.scrollWidth, client: e.clientWidth }));
      expect(
        overflow.scroll,
        `${area} overflow at ${width}`,
      ).toBeLessThanOrEqual(overflow.client + 1);
      if ([390, 1440].includes(width) && area)
        await ops.screenshot({ path: `${output}/${area}-${width}.png` });
    }
    await navigate(ops, "");
    await ops.screenshot({ path: `${output}/overview-${width}.png` });
  }
  await ops.setViewportSize({ width: 390, height: 844 });
  await ops
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await ops
    .getByRole("navigation", { name: "Mobile Operations navigation" })
    .getByRole("link", { name: "Orders", exact: true })
    .click();
  await expect(
    ops.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();
  const axe = await new AxeBuilder({ page: ops }).include(".op-app").analyze();
  expect(
    axe.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
  await ops.getByRole("button", { name: /Notifications \(/ }).click();
  await expect(
    ops.getByRole("dialog", { name: "Notifications", exact: true }),
  ).toBeVisible();
  await ops.getByRole("button", { name: "Mark all as read" }).click();
  await expect(ops.getByText("0 unread", { exact: true })).toBeVisible();
  await ops.keyboard.press("Escape");
  await ops.getByRole("button", { name: /Open account menu/ }).click();
  await ops.getByRole("button", { name: "Sign out of ShopSure" }).click();
  await expect(
    ops.getByRole("heading", { name: "Sign in to Operations" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Me", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("retailer onboarding review, catalog approval, scoped invitations, storage guards, support and filtered export", async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.goto("/?operationsLogin=1");
  await page.getByRole("button", { name: /Tariro Demo/ }).click();
  await page
    .getByRole("button", { name: "Apply as a retailer", exact: true })
    .click();
  await page
    .getByLabel("Store name", { exact: true })
    .fill("Pilot Fashion Review");
  await page
    .getByLabel("Store description")
    .fill("A fictional retailer for the operations acceptance test.");
  await page.getByRole("button", { name: "Continue application" }).click();
  await page
    .getByRole("button", { name: "Use fictional document fixture" })
    .click();
  await page
    .getByLabel("Date of birth on sample identity document")
    .fill("1998-06-15");
  await page.getByRole("button", { name: "Continue application" }).click();
  await page
    .getByRole("button", { name: "Simulate identity and liveness check" })
    .click();
  await page.getByRole("button", { name: "Submit demo application" }).click();
  await expect(
    page.getByRole("heading", { name: "Under review", exact: true }),
  ).toBeVisible();
  const ops = await admin(page);
  await ops.setViewportSize({ width: 1440, height: 900 });
  await navigate(ops, "retailers");
  await ops.getByRole("button", { name: /Pilot Fashion Review/ }).click();
  await expect(
    ops.getByRole("button", { name: "Approve retailer", exact: true }),
  ).toBeDisabled();
  for (const checkbox of await ops
    .locator(".op-application-detail input[type=checkbox]")
    .all())
    await checkbox.check();
  await ops
    .getByLabel("Internal review notes")
    .fill("Demo evidence reviewed; suitable pilot business.");
  await ops.locator(".op-workspace").evaluate((e) => (e.scrollTop = 0));
  await ops.screenshot({ path: `${output}/partner-approvals-desktop.png` });
  await ops
    .getByRole("button", { name: "Approve retailer", exact: true })
    .click();
  await ops.getByRole("button", { name: "Confirm decision" }).click();
  await expect(
    ops.locator(".op-application-detail .op-detail-summary"),
  ).toContainText("Approved");
  await ops.getByRole("tab", { name: "Product reviews" }).click();
  await ops
    .getByRole("button", { name: "Studio Review Sample", exact: false })
    .first()
    .click();
  await ops.getByRole("button", { name: "Approve listing" }).click();
  await expect(ops.getByRole("status")).toContainText("shared catalog");
  await navigate(ops, "invitations");
  await ops.getByRole("button", { name: "New invitation" }).click();
  await ops.getByLabel("Recipient name").fill("Fictional Courier");
  await ops.getByLabel("Email address").fill("fictional@example.test");
  await ops
    .getByLabel("Organization", { exact: true })
    .selectOption("shopsure");
  await ops.getByRole("button", { name: "Create demo invitation" }).click();
  await expect(ops.getByRole("status")).toContainText("no email sent");
  await ops
    .getByRole("button", {
      name: "Fictional Courier · fictional@example.test",
      exact: true,
    })
    .click();
  await ops.getByRole("button", { name: "Revoke", exact: true }).click();
  await ops.getByRole("button", { name: "Confirm decision" }).click();
  await expect(
    ops.getByRole("dialog", { name: "Invitation details" }),
  ).toContainText("Revoked");
  await ops.keyboard.press("Escape");
  await navigate(ops, "centres/kadoma");
  await ops
    .getByRole("dialog", { name: "Kadoma Collection Centre", exact: true })
    .getByRole("button", { name: "Storage", exact: true })
    .click();
  await ops.getByRole("button", { name: "A-01", exact: true }).click();
  await ops.getByLabel("Capacity (parcel slots)").fill("3");
  await ops.getByRole("button", { name: "Save configuration" }).click();
  await expect(ops.getByRole("status")).toContainText("configuration saved");
  await ops.keyboard.press("Escape");
  await navigate(ops, "support");
  await ops.getByRole("button", { name: "New case" }).click();
  await ops
    .getByLabel("Subject", { exact: true })
    .fill("Inspect pilot packaging");
  await ops
    .getByLabel("Description", { exact: true })
    .fill("Check the packaging condition before any handoff.");
  await ops.getByRole("button", { name: "Create case", exact: true }).click();
  await ops.getByRole("button", { name: /View SUP-/ }).click();
  await ops.getByRole("button", { name: "Assign to me" }).click();
  await ops.getByLabel("Case status").selectOption("Resolved");
  await ops
    .getByLabel("Internal note / resolution")
    .fill("Packaging inspected and documented. Custody unchanged.");
  await ops.getByRole("button", { name: "Save case update" }).click();
  await expect(ops.getByRole("dialog")).toContainText("Resolved");
  await ops.keyboard.press("Escape");
  await navigate(ops, "reports");
  await ops.getByLabel("Report date range").selectOption("30");
  const download = ops.waitForEvent("download");
  await ops.getByRole("button", { name: "Export report" }).click();
  const file = await download;
  await file.saveAs(`${output}/filtered-report.csv`);
  expect(file.suggestedFilename()).toContain("30-days");
  await ops.setViewportSize({ width: 390, height: 844 });
  await navigate(ops, "retailers/retailer-customer-demo");
  await expect(
    ops.getByRole("dialog", { name: "Retailer application", exact: true }),
  ).toBeVisible();
  await ops.screenshot({ path: `${output}/partner-approvals-mobile.png`, animations: 'disabled' });
  await ops.keyboard.press("Escape");
  // Return to the customer fixture; approved application must unlock the actual Studio.
  await page.goto("/?operationsLogin=1");
  await page.getByRole("button", { name: /Tariro Demo/ }).click();
  await page
    .getByRole("button", { name: "Apply as a retailer", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Open my Studio", exact: true })
    .click();
  await expect(page.locator('[data-workspace="studio"]')).toBeVisible();
});
test("direct access denies customers and unsigned sessions; invalid routes recover", async ({
  page,
}) => {
  await page.goto("/operations");
  await expect(
    page.getByRole("heading", { name: "Sign in to Operations" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Sign in to ShopSure", exact: true })
    .click();
  await page.getByRole("button", { name: /Tariro Demo/ }).click();
  await page.goto("/operations/orders");
  await expect(
    page.getByRole("heading", { name: "Access restricted" }),
  ).toBeVisible();
  await expect(page.locator(".op-main")).toHaveCount(0);
  const ops = await admin(page);
  await navigate(ops, "unknown");
  await expect(
    ops.getByRole("heading", { name: "Page not found", exact: true }).first(),
  ).toBeVisible();
});
test("courier reassignment and centre storage use the same records as Courier and Collect", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  await page.goto("/?operationsLogin=1");
  await page.getByRole("button", { name: /Tawanda Moyo/ }).click();
  await page.getByRole("button", { name: "Load shared courier demo" }).click();
  await expect(
    page.getByRole("button", { name: "View assignment", exact: true }).first(),
  ).toBeVisible();
  const entry = await context.newPage(),
    ops = await admin(entry);
  await ops.setViewportSize({ width: 1440, height: 900 });
  await navigate(ops, "shipments");
  await ops
    .getByRole("button", { name: /^View PB-/ })
    .first()
    .click();
  await ops
    .getByRole("button", { name: "Assign courier", exact: true })
    .click();
  await ops.getByLabel("Delivery organization").selectOption("demo-carrier");
  await ops
    .getByLabel("Authorized courier")
    .selectOption("contract-courier-demo");
  await ops
    .getByLabel("Reassignment reason")
    .fill("Delegate the pending pickup to the approved demonstration carrier.");
  await ops.getByRole("button", { name: "Confirm assignment" }).click();
  await expect(ops.getByRole("status")).toContainText("assignment saved");
  const partner = await context.newPage();
  await partner.goto("/?operationsLogin=1");
  await partner.getByRole("button", { name: /Rudo Demo/ }).click();
  await expect(
    partner
      .getByRole("button", { name: "View assignment", exact: true })
      .first(),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "View assignment", exact: true }),
  ).toHaveCount(0);
  const collect = await context.newPage();
  await collect.goto("/?operationsLogin=1&collectDemo=1");
  await collect.getByRole("button", { name: /Collect Operator/ }).click();
  // SS-1028 already belongs to the upstream courier journey, so Collect's
  // fixture correctly keeps seven other ready parcels instead of replacing it.
  await expect(
    collect.getByRole("button", { name: /7 Ready for collection/ }),
  ).toBeVisible();
  await navigate(ops, "centres/kadoma");
  await ops
    .getByRole("dialog", { name: "Kadoma Collection Centre", exact: true })
    .getByRole("button", { name: "Storage", exact: true })
    .click();
  await ops.getByRole("button", { name: "A-01", exact: true }).click();
  await ops.getByLabel("Capacity (parcel slots)").fill("3");
  await ops.getByRole("button", { name: "Save configuration" }).click();
  await expect(ops.getByRole("status")).toContainText("configuration saved");
  const canonical = await collect.evaluate(async () => {
    const { readStudioSnapshot } = await import("/src/studio/persistence.js");
    const state = await readStudioSnapshot();
    return {
      capacity: state.storageLocations.find(
        (l) => l.locationId === "kadoma:A-01",
      ).capacity,
      courier: state.pickupBatches[0].assignedCourierId,
      ready: state.parcels.filter(
        (p) => p.centreId === "kadoma" && p.collectStatus === "READY",
      ).length,
    };
  });
  expect(canonical.capacity).toBe(3);
  expect(canonical.courier).toBe("contract-courier-demo");
  expect(canonical.ready).toBe(7);
  await ops.screenshot({ path: `${output}/shared-centre-storage.png` });
});
test("popup-blocked login gives explicit recovery and access stays guarded", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.open = () => null;
  });
  await page.goto("/?operationsLogin=1");
  await page.getByRole("button", { name: /Platform Operations/ }).click();
  await expect(page.getByRole("alert")).toContainText(
    "blocked the Operations tab",
  );
  await page.getByRole("link", { name: "Continue in this tab" }).click();
  await expect(
    page.getByRole("heading", { name: "Operations overview", exact: true }),
  ).toBeVisible();
});
test("all Operations screens have no detected axe violations on desktop and mobile", async ({
  page,
}) => {
  test.setTimeout(180000);
  const ops = await admin(page);
  for (const width of [1440, 390]) {
    await ops.setViewportSize({ width, height: 900 });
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
      await navigate(ops, area);
      const results = await new AxeBuilder({ page: ops })
        .include(".op-app")
        .analyze();
      expect(
        results.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
        `${area || "overview"} at ${width}`,
      ).toEqual([]);
    }
  }
});
