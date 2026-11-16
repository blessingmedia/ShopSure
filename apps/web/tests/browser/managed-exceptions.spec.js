import { test, expect } from "./fixtures/shared-demo.js";
test("retailer reports an unavailable SKU, ShopSure cancels the order and the SKU stops selling", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Boutique Operations", exact: false })
    .click();
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Orders", exact: true })
    .click();
  await page
    .locator('[data-studio-order="SS-STUDIO-1028"] .studio-order-main')
    .click();
  await page.getByRole("button", { name: "Report issue", exact: true }).click();
  await expect(page.locator(".studio-detail-summary")).toContainText(
    "Cancelled",
  );
  await expect(
    page.getByRole("button", { name: "Confirm available", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "All orders", exact: true }).click();
  await expect(
    page.locator('[data-studio-order="SS-STUDIO-1028"]'),
  ).toContainText("Cancelled");
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Products", exact: true })
    .click();
  const card = page.locator('[data-studio-product="tailored-blazer"]');
  await card.getByRole("button", { name: "Edit stock", exact: true }).click();
  await expect(
    page.getByLabel("Emerald Tailored Blazer Emerald S available quantity", {
      exact: true,
    }),
  ).toHaveValue("0");
  await page
    .getByRole("button", { name: "Back to products", exact: true })
    .click();
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await page
    .getByRole("button", { name: "Switch to Shopping", exact: false })
    .click();
  await page
    .getByRole("button", {
      name: "Add Emerald Tailored Blazer to cart",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "S", exact: true }),
  ).toBeDisabled();
});
