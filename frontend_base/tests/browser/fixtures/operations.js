import { expect } from "@playwright/test";
export async function openAdmin(page, click) {
  const pending = page.waitForEvent("popup");
  await click();
  const ops = await pending;
  await ops.setViewportSize({ width: 1440, height: 900 });
  await expect(
    ops.getByRole("heading", { name: "Operations overview", exact: true }),
  ).toBeVisible();
  return ops;
}
export async function approveApplication(ops, name) {
  await ops.goto("/operations/retailers");
  await ops.getByRole("button", { name: new RegExp(name) }).click();
  for (const check of await ops
    .locator(".op-application-detail input[type=checkbox]")
    .all())
    await check.check();
  await ops
    .getByRole("button", { name: "Approve retailer", exact: true })
    .click();
  await ops.getByRole("button", { name: "Confirm decision" }).click();
  await expect(
    ops.locator(".op-application-detail .op-detail-summary"),
  ).toContainText("Approved");
}
export async function approveListing(ops, name) {
  await ops.goto("/operations/retailers?tab=products");
  await ops.getByRole("button", { name, exact: true }).click();
  await ops
    .getByRole("button", { name: "Approve listing", exact: true })
    .click();
  await expect(ops.getByRole("status")).toContainText("shared catalog");
}
export async function exitAdmin(ops, page) {
  await ops.getByRole("button", { name: /Open account menu/ }).click();
  await ops.getByRole("button", { name: "Sign out of ShopSure" }).click();
  await ops.close();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Me", exact: true }),
  ).toBeVisible();
}
