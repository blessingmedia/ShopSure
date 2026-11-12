import { test, expect } from "./fixtures/shared-demo.js";
test.setTimeout(120000);
async function enter(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Boutique Operations", exact: false })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
}
async function tab(page, name) {
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name, exact: true })
    .click();
}
test("listing filters, validation and confirmed archive/restore have real effects", async ({
  page,
}) => {
  await enter(page);
  await tab(page, "Products");
  await page.getByRole("button", { name: "Published", exact: true }).click();
  await expect(page.locator("[data-studio-product]")).toHaveCount(12);
  await page.getByRole("button", { name: "Low stock", exact: true }).click();
  await expect(page.locator("[data-studio-product]")).toHaveCount(1);
  await page.getByRole("button", { name: "Drafts", exact: true }).click();
  await expect(page.locator("[data-studio-product]")).toHaveCount(1);
  await page
    .getByRole("button", {
      name: "Actions for Seasonal Blazer Edit",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Archive product", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm archive", exact: true })
    .click();
  await expect(page.locator("[data-studio-product]")).toHaveCount(0);
  await page.getByRole("button", { name: "Archived", exact: true }).click();
  await expect(page.locator("[data-studio-product]")).toHaveCount(2);
  await page
    .getByRole("button", {
      name: "Actions for Seasonal Blazer Edit",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Restore as draft", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm restore", exact: true })
    .click();
  await page.getByRole("button", { name: "Drafts", exact: true }).click();
  await expect(page.locator("[data-studio-product]")).toHaveCount(1);
  await page.getByLabel("Search Studio products").fill("missing style");
  await expect(
    page.getByRole("heading", { name: "No listings match" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await page.getByRole("button", { name: "Add product", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("valid positive price");
  await page
    .getByLabel("Product images", { exact: true })
    .setInputFiles({
      name: "bad.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    });
  await expect(
    page.getByRole("alert").filter({ hasText: "JPEG, PNG or WebP" }),
  ).toBeVisible();
});
test("notifications, operating hours and fictional payout settings persist", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: /Studio notifications/ }).click();
  await page
    .getByRole("button", { name: "Mark all as read", exact: true })
    .click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Studio notifications", exact: true }),
  ).toBeVisible();
  await tab(page, "Store");
  await page
    .getByRole("button", { name: "Business hours", exact: false })
    .click();
  await page.getByLabel("Monday–Friday", { exact: true }).fill("10:00–18:00");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await page.reload();
  await page
    .getByRole("button", { name: "Business hours", exact: false })
    .click();
  await expect(page.getByLabel("Monday–Friday", { exact: true })).toHaveValue(
    "10:00–18:00",
  );
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page
    .getByRole("button", { name: "Payment settings", exact: false })
    .click();
  await page
    .getByLabel("Fictional payout reference", { exact: true })
    .fill("REAL-NOT-ALLOWED");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("fictional reference");
  await page
    .getByLabel("Fictional payout reference", { exact: true })
    .fill("DEMO-STUDIO-TEST");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await page
    .getByRole("button", { name: "Return policy", exact: false })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "cannot override the platform policy",
  );
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page
    .getByRole("button", { name: "Delivery corridor", exact: false })
    .click();
  await expect(page.getByRole("dialog")).toContainText("USD 0.029");
  await expect(page.getByRole("dialog").getByRole("textbox")).toHaveCount(0);
});
test("retailer purchases another merchant's item through the existing checkout", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await page
    .getByRole("button", { name: "Switch to Shopping", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Add Oversized Hoodie to cart", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Grey", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "M", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm variant", exact: true })
    .click();
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await page
    .getByRole("button", { name: "Continue to Checkout", exact: false })
    .click();
  await expect(
    page.getByRole("heading", { name: "Delivery & collection" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Harare Demo Collection Hub", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Review shipping & items", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Place demo order", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Order details" }),
  ).toBeVisible();
  await expect(page.locator(".order-number")).toContainText("SS-");
});
