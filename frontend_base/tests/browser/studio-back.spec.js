import { test, expect } from "./fixtures/shared-demo.js";
test.setTimeout(90000);
async function enter(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: /Partner & staff demo/ }).click();
  await page.getByRole("button", { name: /Boutique Operations/ }).click();
  await expect(page.locator('[data-workspace="studio"]')).toBeVisible();
}
async function tab(page, name) {
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name, exact: true })
    .click();
}
test("product editor back exits every step and Products tab clears the editor route", async ({
  page,
}) => {
  await enter(page);
  await tab(page, "Products");
  await page
    .getByRole("button", { name: "Edit Emerald Tailored Blazer", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back to products", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Products", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Edit Emerald Tailored Blazer", exact: true })
    .click();
  await tab(page, "Products");
  await expect(
    page.getByRole("heading", { name: "Products", exact: true }),
  ).toBeVisible();
  for (const step of [1, 2]) {
    await page
      .getByRole("button", {
        name: "Edit Emerald Tailored Blazer",
        exact: true,
      })
      .click();
    for (let i = 0; i < step; i++)
      await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page
      .getByRole("button", { name: "Back to products", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Products", exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "Add product", exact: true }).click();
  await page
    .getByRole("button", { name: "Back to products", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Products", exact: true }),
  ).toBeVisible();
});
test("order details, collections and public preview return to their named parent screens", async ({
  page,
}) => {
  await enter(page);
  await tab(page, "Orders");
  await page
    .locator("[data-studio-order]")
    .first()
    .getByRole("button", { name: /View details/ })
    .click();
  await page.getByRole("button", { name: "All orders", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();
  await tab(page, "Store");
  await page
    .getByRole("button", {
      name: "Collections Organize products into collections",
      exact: false,
    })
    .click();
  await page
    .getByRole("button", { name: "Back to store", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Store", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /View public store/ }).click();
  await page.getByRole("button", { name: "Workwear", exact: true }).click();
  await page.getByRole("button", { name: "All styles", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "All styles", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "View Emerald Tailored Blazer", exact: true })
    .click();
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Public store preview", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Back to Studio", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Store", exact: true }),
  ).toBeVisible();
});
test("editor Previous and customer preview back preserve the open editor", async ({
  page,
}) => {
  await enter(page);
  await tab(page, "Products");
  await page
    .getByRole("button", { name: "Edit Emerald Tailored Blazer", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "Full customer preview", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Customer product preview", exact: true })
    .getByRole("button", { name: "Go back", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.locator('.studio-editor-steps [aria-current="step"]'),
  ).toContainText("Review");
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(
    page.locator('.studio-editor-steps [aria-current="step"]'),
  ).toContainText("Variants");
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Product name", exact: true }),
  ).toHaveValue("Emerald Tailored Blazer");
  await page
    .getByRole("button", { name: "Back to products", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Products", exact: true }),
  ).toBeVisible();
});
test("browser Back and refreshed-editor back return reliably to parent routes", async ({
  page,
}) => {
  await enter(page);
  await tab(page, "Products");
  await page
    .getByRole("button", { name: "Edit Emerald Tailored Blazer", exact: true })
    .click();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Products", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
  await tab(page, "Products");
  await page
    .getByRole("button", { name: "Edit Emerald Tailored Blazer", exact: true })
    .click();
  await page.reload();
  await page
    .getByRole("button", { name: "Back to products", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Products", exact: true }),
  ).toBeVisible();
});
test("all Store settings and collection editor dismiss to the screen underneath", async ({
  page,
}) => {
  await enter(page);
  await tab(page, "Store");
  for (const name of [
    "Storefront details",
    "Business hours",
    "Return policy",
    "Payment settings",
    "ShopSure review status",
    "Delivery corridor",
  ]) {
    await page
      .locator(".studio-settings-row")
      .filter({ hasText: name })
      .click();
    const dialog = page.getByRole("dialog", { name, exact: true });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Store", exact: true }),
    ).toBeVisible();
  }
  await page
    .getByRole("button", {
      name: "Collections Organize products into collections",
      exact: false,
    })
    .click();
  await page
    .getByRole("button", { name: "Create collection", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back to store", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Store", exact: true }),
  ).toBeVisible();
});
