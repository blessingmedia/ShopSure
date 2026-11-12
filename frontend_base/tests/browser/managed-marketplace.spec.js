import { test, expect } from "./fixtures/shared-demo.js";
import path from "node:path";
test.setTimeout(180000);
async function access(page, name) {
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page.getByRole("button", { name, exact: false }).click();
}
async function shopping(page) {
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await page
    .getByRole("button", { name: "Switch to Shopping", exact: false })
    .click();
}
for (const width of [360, 412])
  test(`connected retailer application, SKU inventory, purchase and ShopSure custody at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await access(page, "Tariro Demo");
    await page
      .getByRole("button", { name: "Apply as a retailer", exact: true })
      .click();
    await page
      .getByLabel("Store name", { exact: true })
      .fill("Demo Independent Fashion");
    await page
      .getByLabel("Store description")
      .fill("A fictional independent fashion store.");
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
    await expect(
      page.getByRole("button", { name: "Open my Studio" }),
    ).toHaveCount(0);
    await page.screenshot({
      path: `docs/verification/retailer-application-${width}.png`,
    });
    await page.reload();
    await access(page, "Platform Operations");
    await page.getByRole("button", { name: "Retailers", exact: true }).click();
    const application = page.locator(".panel").filter({
      has: page.getByRole("heading", {
        name: "Demo Independent Fashion",
        exact: true,
      }),
    });
    await application
      .getByRole("button", { name: "Approve demo retailer" })
      .click();
    await expect(
      application.getByText("Approved", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Exit", exact: true }).click();
    await access(page, "Tariro Demo");
    await page
      .getByRole("button", { name: "Apply as a retailer", exact: true })
      .click();
    await page.getByRole("button", { name: "Open my Studio" }).click();
    await expect(page.locator('[data-workspace="studio"]')).toBeVisible({
      timeout: 45000,
    });
    await page
      .getByRole("button", { name: "Add product", exact: true })
      .click();
    await page
      .getByLabel("Product name", { exact: true })
      .fill("Independent Demo Dress");
    await page
      .getByLabel("Description", { exact: true })
      .fill("A sample dress for the connected demo.");
    await page.getByLabel("Price (USD)", { exact: true }).fill("30.00");
    await page
      .getByLabel("Product images", { exact: true })
      .setInputFiles(path.resolve("public/assets/clean-dress.webp"));
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByLabel("Colors", { exact: true }).fill("Ivory");
    await page.getByLabel("Sizes", { exact: true }).fill("S, M");
    await page
      .getByLabel("Independent Demo Dress Ivory M available quantity", {
        exact: true,
      })
      .fill("2");
    await page
      .getByLabel("Low-stock threshold (optional)", { exact: true })
      .fill("1");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page
      .getByRole("button", { name: "Submit for ShopSure review", exact: true })
      .click();
    const card = page
      .locator("[data-studio-product]")
      .filter({ hasText: "Independent Demo Dress" });
    await expect(card).toContainText("Available: 2");
    await card.getByRole("button", { name: "Edit stock", exact: true }).click();
    await page
      .getByLabel("Independent Demo Dress Ivory M available quantity", {
        exact: true,
      })
      .fill("3");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page
      .getByRole("button", { name: "Submit for ShopSure review", exact: true })
      .click();
    await expect(card).toContainText("Available: 3");
    await page.screenshot({
      path: `docs/verification/retailer-stock-${width}.png`,
    });
    await shopping(page);
    await access(page, "Platform Operations");
    await page.getByRole("button", { name: "Listings", exact: true }).click();
    await page
      .getByRole("button", {
        name: "Approve Independent Demo Dress",
        exact: true,
      })
      .click();
    await expect(
      page.getByText(
        "Independent Demo Dress approved and visible in Shopping.",
        { exact: true },
      ),
    ).toBeVisible();
    await page.getByRole("button", { name: "Exit", exact: true }).click();
    await access(page, "Tariro Demo");
    await page.getByRole("button", { name: "Shop", exact: true }).click();
    await page
      .getByRole("button", {
        name: "Add Independent Demo Dress to cart",
        exact: true,
      })
      .click();
    const variant = page.getByRole("dialog");
    await expect(
      variant.getByRole("button", { name: "S", exact: true }),
    ).toBeDisabled();
    await variant.getByRole("button", { name: "M", exact: true }).click();
    await variant.getByRole("button", { name: "Confirm variant" }).click();
    await page.getByRole("button", { name: "Cart", exact: true }).click();
    await page.getByRole("button", { name: "Continue to Checkout" }).click();
    await page
      .getByRole("button", { name: "Harare Demo Collection Hub", exact: false })
      .click();
    await page.getByRole("button", { name: "Review shipping & items" }).click();
    await page.getByRole("button", { name: "Place demo order" }).dblclick();
    await expect(
      page.getByRole("heading", { name: "Order details" }),
    ).toBeVisible();
    const id = (await page.locator(".order-number").innerText()).split(/\s/)[0];
    await page.reload();
    await page.getByRole("button", { name: "Me", exact: true }).click();
    await page.getByRole("button", { name: "My Studio", exact: true }).click();
    await page.getByRole("button", { name: "Products", exact: true }).click();
    await page.getByRole("button", { name: "All", exact: true }).click();
    await expect(card).toContainText("Available: 2");
    await page.getByRole("button", { name: "Orders", exact: true }).click();
    await page
      .locator(`[data-studio-order="${id}"] .studio-order-main`)
      .click();
    await page
      .getByRole("button", { name: "Confirm available", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Ready for collection", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: /pack|dispatch|delivered/i }),
    ).toHaveCount(0);
    await page.screenshot({
      path: `docs/verification/retailer-ready-${width}.png`,
    });
    await shopping(page);
    await page.getByRole("button", { name: "Me", exact: true }).click();
    await page
      .getByRole("button", { name: "My orders & collection QR", exact: false })
      .click();
    await page.getByRole("button", { name: new RegExp(id) }).click();
    await expect(page.locator("[data-order-status]")).toHaveText(
      "Preparing for ShopSure collection",
    );
    await expect(
      page.getByRole("heading", { name: "Your collection QR", exact: true }),
    ).toHaveCount(0);
    await page.goto("/");
    await page.getByRole("button", { name: "Me", exact: true }).click();
    await page.getByRole("button", { name: "My Studio", exact: true }).click();
    await page
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: "Orders", exact: true })
      .click();
    await page.getByRole("button", { name: /Collection PB-0001/ }).click();
    await expect(
      page.getByText("Awaiting a ShopSure collector and collection window.", {
        exact: false,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", { name: "Pickup QR for PB-0001", exact: true }),
    ).toHaveCount(0);
    expect(errors).toEqual([]);
  });
