import { test, expect } from "./fixtures/shared-demo.js";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
test.setTimeout(120000);
export async function enterStudio(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Boutique Operations", exact: false })
    .click();
  await expect(page.locator('[data-workspace="studio"]')).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
}
async function studioTab(page, name) {
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name, exact: true })
    .click();
}
async function shopping(page) {
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await page
    .getByRole("button", { name: "Switch to Shopping", exact: false })
    .click();
}
test("A: approved retailer switches workspaces, preserves shopping state and restores Studio tab", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enterStudio(page);
  await studioTab(page, "Store");
  await shopping(page);
  await page
    .getByRole("button", { name: "Save Emerald Tailored Blazer", exact: true })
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
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: "My Studio", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Store", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Store", exact: true }),
  ).toBeVisible();
  await shopping(page);
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await expect(page.getByRole("heading", { name: "My bag (1)" })).toBeVisible();
  expect(errors).toEqual([]);
});
test("B G: real image upload, draft persistence, editing and review submission", async ({
  page,
}) => {
  await enterStudio(page);
  await studioTab(page, "Products");
  await page.getByRole("button", { name: "Add product", exact: true }).click();
  await page
    .getByLabel("Product name", { exact: true })
    .fill("Studio Test Linen Dress");
  await page
    .getByLabel("Description", { exact: true })
    .fill("A fictional product for the local workflow test.");
  await page.getByLabel("Price (USD)", { exact: true }).fill("42.50");
  await page
    .getByLabel("Product images", { exact: true })
    .setInputFiles(path.resolve("public/assets/clean-dress.webp"));
  await expect(
    page.getByRole("img", { name: "Selected image 1" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Colors", { exact: true }).fill("Emerald");
  await page.getByLabel("Sizes", { exact: true }).fill("S, M");
  await page
    .getByLabel("Studio Test Linen Dress Emerald M available quantity", {
      exact: true,
    })
    .fill("4");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.locator("[data-studio-product]")).toContainText([
    "Studio Test Linen Dress",
  ]);
  await page.reload();
  await expect(
    page
      .locator("[data-studio-product]")
      .filter({ hasText: "Studio Test Linen Dress" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Edit Studio Test Linen Dress", exact: true })
    .click();
  await page
    .getByLabel("Product name", { exact: true })
    .fill("Studio Test Linen Dress Updated");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "Full customer preview", exact: true })
    .click();
  const preview = page.getByRole("dialog", {
    name: "Customer product preview",
    exact: true,
  });
  await expect(preview).toContainText("Product preview only");
  await expect(
    preview.getByRole("button", { name: /Add to Cart/ }),
  ).toHaveCount(0);
  await preview
    .getByRole("button", { name: "Size Guide", exact: true })
    .click();
  const guide = page.getByRole("dialog", {
    name: "Size guide preview",
    exact: true,
  });
  await expect(guide).toContainText("No fit guarantee");
  await guide.getByRole("button", { name: "Close", exact: true }).click();
  await preview.getByRole("button", { name: "Close", exact: true }).click();
  await page
    .getByRole("button", { name: "Submit for ShopSure review", exact: true })
    .click();
  await expect(
    page
      .locator("[data-studio-product]")
      .filter({ hasText: "Studio Test Linen Dress Updated" }),
  ).toBeVisible();
  await shopping(page);
  await page
    .getByRole("button", { name: "Search products", exact: true })
    .click();
  await page.getByRole("searchbox").fill("Studio Test Linen Dress Updated");
  await expect(page.locator("[data-product-id]")).toHaveCount(0);
});
test("D E: fulfillment follows permitted transitions and analytics date ranges work", async ({
  page,
}) => {
  await enterStudio(page);
  await studioTab(page, "Orders");
  await page
    .locator('[data-studio-order="SS-STUDIO-1028"] .studio-order-main')
    .click();
  await page
    .getByRole("button", { name: "Confirm available", exact: true })
    .click();
  await expect(page.locator(".studio-detail-summary")).toContainText(
    "Availability confirmed",
  );
  await page
    .getByRole("button", { name: "Ready for collection", exact: true })
    .click();
  await expect(page.locator(".studio-detail-summary")).toContainText(
    "Ready for ShopSure collection",
  );
  await expect(
    page.getByRole("button", {
      name: /confirm.*receipt|mark.*delivered|Hand off to ShopSure/i,
    }),
  ).toHaveCount(0);
  await studioTab(page, "Insights");
  const first = await page.locator(".studio-insight-metrics").innerText();
  await page.getByLabel("Insights date range").selectOption("30");
  expect(await page.locator(".studio-insight-metrics").innerText()).not.toEqual(
    first,
  );
  await expect(page.locator(".studio-chart")).toBeVisible();
});
test("C: staff approval publishes the shared listing and stock edits reach Shopping", async ({
  page,
}) => {
  await enterStudio(page);
  await shopping(page);
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Platform Operations", exact: false })
    .click();
  await page.getByRole("button", { name: "Listings", exact: true }).click();
  await page
    .getByRole("button", { name: "Approve Studio Review Sample", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("visible in Shopping");
  await page.getByRole("button", { name: "Exit", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Boutique Operations", exact: false })
    .click();
  await studioTab(page, "Products");
  await page.getByRole("button", { name: "Published", exact: true }).click();
  await page
    .getByRole("button", { name: "Edit Studio Review Sample", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator(".studio-stock-row input")).toHaveCount(4);
  for (const input of await page.locator(".studio-stock-row input").all())
    await input.fill("0");
  expect(
    await page
      .locator(".studio-stock-row input")
      .evaluateAll((nodes) => nodes.map((n) => n.value)),
  ).toEqual(["0", "0", "0", "0"]);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "Save published changes", exact: true })
    .click();
  await expect(
    page.locator('[data-studio-product="studio-review-sample"]'),
  ).toContainText("Available: 0");
  await shopping(page);
  const card = page.locator('[data-product-id="studio-review-sample"]');
  await expect(card).toContainText("Options unavailable");
  await card
    .getByRole("button", {
      name: "Add Studio Review Sample to cart",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "M", exact: true }),
  ).toBeDisabled();
});
test("F: storefront uploads, collections and public preview persist together", async ({
  page,
}) => {
  await enterStudio(page);
  await studioTab(page, "Store");
  await page
    .getByRole("button", { name: "Storefront details", exact: false })
    .click();
  await page
    .getByLabel("Store description", { exact: true })
    .fill(
      "A carefully curated local wardrobe. Fictional Studio test description.",
    );
  await page
    .getByLabel("Store cover image", { exact: true })
    .setInputFiles(path.resolve("public/assets/clean-blazer.webp"));
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator(".studio-store-identity")).toContainText(
    "Fictional Studio test description",
  );
  await page
    .getByRole("button", { name: "Collections", exact: false })
    .last()
    .click();
  await page
    .getByRole("button", { name: "Create collection", exact: true })
    .click();
  await page
    .getByLabel("Collection name", { exact: true })
    .fill("Evening Edit");
  await page
    .getByRole("checkbox", { name: "Pleated Maxi Dress", exact: false })
    .check();
  await page
    .getByRole("button", { name: "Save collection", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Preview Evening Edit", exact: true })
    .click();
  await expect(page.locator("[data-product-id]")).toHaveCount(1);
  await expect(
    page.locator('[data-product-id="pleated-maxi-dress"]'),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator(".studio-store-identity")).toContainText(
    "Fictional Studio test description",
  );
  await expect(page.locator("[data-product-id]")).toHaveCount(1);
});
test("H: customer-only sessions have no retailer workspace access", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page.getByRole("button", { name: "Tariro Demo", exact: false }).click();
  await expect(
    page.getByRole("button", { name: "My Studio", exact: true }),
  ).toHaveCount(0);
  await page.goto("/?workspace=studio");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await expect(page.locator('[data-workspace="studio"]')).toHaveCount(0);
});
test("I: Studio tabs and profile pass automated accessibility and preserve a painted shell", async ({
  page,
}, testInfo) => {
  await enterStudio(page);
  const samples = page.evaluate(
    () =>
      new Promise((resolve) => {
        const result = [],
          start = performance.now();
        function frame() {
          const root = document.querySelector('[data-workspace="studio"]');
          result.push(
            !!root &&
              !!root.querySelector(".studio-header") &&
              !!root.querySelector(".studio-bottom-nav") &&
              getComputedStyle(root).opacity === "1",
          );
          if (performance.now() - start < 1600) requestAnimationFrame(frame);
          else resolve(result);
        }
        requestAnimationFrame(frame);
      }),
  );
  for (const name of ["Products", "Orders", "Insights", "Store", "Overview"])
    await studioTab(page, name);
  expect((await samples).every(Boolean)).toBeTruthy();
  for (const name of ["Overview", "Products", "Orders", "Insights", "Store"]) {
    await studioTab(page, name);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    await testInfo.attach(name + "-axe.json", {
      body: JSON.stringify(result.violations, null, 2),
      contentType: "application/json",
    });
    expect.soft(result.violations, name).toEqual([]);
  }
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Retailer profile menu" }),
  ).toBeFocused();
});
