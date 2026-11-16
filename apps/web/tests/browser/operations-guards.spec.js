import { test, expect } from "./fixtures/shared-demo.js";
import { openAdmin } from "./fixtures/operations.js";
test.use({ actionTimeout: 15000 });
test("an expiring demo session removes Operations access without navigation", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "shopsure-demo-v2-customer-session",
      JSON.stringify({
        id: "admin-demo",
        role: "admin",
        name: "Expiring demo Admin",
        expiresAt: Date.now() + 4000,
      }),
    );
  });
  await page.goto("/operations");
  await expect(
    page.getByRole("heading", { name: "Operations overview", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Session expired", exact: true }),
  ).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".op-main")).toHaveCount(0);
});
test("review reasons stay separate from internal notes; centre proposals stay in setup", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/?operationsLogin=1");
  const ops = await openAdmin(page, () =>
    page.getByRole("button", { name: /Platform Operations/ }).click(),
  );
  const errors = [];
  ops.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await ops.goto("/operations/retailers/new-retailer");
  await ops
    .getByLabel("Internal review notes")
    .fill("Private reviewer assessment.");
  await ops
    .getByRole("button", { name: "Request more information", exact: true })
    .click();
  const decision = ops.getByRole("dialog", {
    name: "Request more information?",
    exact: true,
  });
  await decision.getByRole("button", { name: "Confirm decision" }).click();
  await expect(decision.getByRole("alert")).toContainText("reason");
  await decision
    .getByLabel("Message to applicant")
    .fill("Please provide the missing business registration evidence.");
  await decision.getByRole("button", { name: "Confirm decision" }).click();
  await expect(
    ops.locator(".op-application-detail .op-detail-summary"),
  ).toContainText("Changes Requested");
  await expect(ops.getByLabel("Internal review notes")).toHaveValue(
    "Private reviewer assessment.",
  );
  await ops.reload();
  await expect(ops.getByLabel("Internal review notes")).toHaveValue(
    "Private reviewer assessment.",
  );
  await ops.goto("/operations/orders");
  await ops
    .getByRole("searchbox", { name: "Search records", exact: true })
    .fill("no-such-order");
  await expect(
    ops.getByRole("heading", { name: "No matching records", exact: true }),
  ).toBeVisible();
  await ops
    .getByRole("searchbox", { name: "Search records", exact: true })
    .fill("");
  await ops.getByLabel("Filter by status").selectOption("Placed");
  await expect(ops.locator(".op-table tbody tr")).toHaveCount(2);
  await ops.goto("/operations/centres");
  await ops.getByRole("button", { name: "Add centre", exact: true }).click();
  await ops
    .getByLabel("Centre name", { exact: true })
    .fill("Norton Pilot Proposal");
  await ops.getByLabel("Town", { exact: true }).selectOption("Norton");
  await ops
    .getByLabel("Location details")
    .fill("Fictional Norton location, pending site verification.");
  await ops.getByRole("button", { name: "Save proposal" }).click();
  await ops
    .getByRole("button", { name: "Norton Pilot Proposal", exact: true })
    .click();
  const centre = ops.getByRole("dialog", {
    name: "Norton Pilot Proposal",
    exact: true,
  });
  await expect(centre).toContainText("Setup");
  await expect(
    centre.getByRole("button", { name: "Reactivate centre" }),
  ).toHaveCount(0);
  await centre.getByRole("button", { name: "Storage", exact: true }).click();
  await ops.getByRole("button", { name: "Add shelf / position" }).click();
  await ops.getByLabel("Zone name").fill("A");
  await ops.getByLabel("Shelf / position code").fill("A-01");
  await ops.getByLabel("Capacity (parcel slots)").fill("2");
  await ops.getByRole("button", { name: "Add position", exact: true }).click();
  await expect(centre).toContainText("0 / 2");
  expect(errors).toEqual([]);
});
