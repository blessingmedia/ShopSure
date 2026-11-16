import { test, expect } from "./fixtures/shared-demo.js";
test("on-hand stock cannot erase reserved units; discrepancy pauses sales and persists", async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?demoTools=1");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Boutique Operations", exact: false })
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
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "M", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm variant" }).click();
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await page.getByRole("button", { name: "Continue to Checkout" }).click();
  await page
    .getByRole("button", { name: "Harare Demo Collection Hub", exact: false })
    .click();
  await page.getByRole("button", { name: "Review shipping & items" }).click();
  await page.getByRole("button", { name: "Place demo order" }).click();
  await page.goto("/?demoTools=1");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: "My Studio", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Products", exact: true })
    .click();
  const card = page.locator('[data-studio-product="tailored-blazer"]');
  await card.getByRole("button", { name: "Edit stock", exact: true }).click();
  await page.getByLabel("Stock entry", { exact: true }).selectOption("onHand");
  await page
    .getByLabel("Emerald Tailored Blazer Emerald M on-hand stock", {
      exact: true,
    })
    .fill("0");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "cannot be below reserved",
  );
  await page
    .getByText("Stock below reserved? Report a discrepancy", { exact: true })
    .click();
  await page
    .getByLabel("Variant with discrepancy", { exact: true })
    .selectOption("tailored-blazer-0-1");
  await page.getByLabel("Actual on-hand count", { exact: true }).fill("0");
  await page
    .getByLabel("Discrepancy reason", { exact: true })
    .fill("Stockroom count found a missing garment");
  await page
    .getByRole("button", { name: "Report stock discrepancy", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Stock discrepancy recorded" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to products" }).click();
  await expect(card).toContainText("Stock issue");
  await page.reload();
  await expect(card).toContainText("Stock issue");
  await card.getByRole("button", { name: "Edit stock", exact: true }).click();
  await expect(
    page
      .getByLabel("Emerald Tailored Blazer Emerald M available quantity", {
        exact: true,
      })
      .locator(".."),
  ).toContainText("1 reserved");
  await page.getByRole("button", { name: "Back to products" }).click();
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
    page.getByRole("dialog").getByRole("button", { name: "M", exact: true }),
  ).toBeDisabled();
  expect(errors).toEqual([]);
});
test("collector harness is absent in normal customer and retailer entry", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await expect(
    page.getByRole("button", {
      name: "SmartHandoff development test harness",
      exact: true,
    }),
  ).toHaveCount(0);
});
