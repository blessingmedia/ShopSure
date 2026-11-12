import { test, expect } from "./fixtures/shared-demo.js";
test.setTimeout(180000);
async function profiles(page) {
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
}
async function studio(page) {
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: "My Studio", exact: true }).click();
}
async function shop(page) {
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await page
    .getByRole("button", { name: "Switch to Shopping", exact: false })
    .click();
}
async function harness(page) {
  await profiles(page);
  await page
    .getByRole("button", {
      name: "SmartHandoff development test harness",
      exact: true,
    })
    .click();
}
for (const [width, height, partial = false] of [
  [360, 800],
  [375, 667],
  [390, 844],
  [412, 915],
  [360, 800, true],
])
  test(`SmartHandoff ordinary UI: stock, QR, two parties, receipt and tracking ${width}${partial ? " partial receipt" : ""}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/?demoTools=1");
    await profiles(page);
    await page
      .getByRole("button", { name: "Boutique Operations", exact: false })
      .click();
    await page
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: "Products", exact: true })
      .click();
    const product = page.locator('[data-studio-product="tailored-blazer"]');
    await product
      .getByRole("button", { name: "Edit stock", exact: true })
      .click();
    await page
      .getByLabel("Stock entry", { exact: true })
      .selectOption("onHand");
    await page
      .getByLabel("Emerald Tailored Blazer Emerald M on-hand stock", {
        exact: true,
      })
      .fill("8");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page
      .getByRole("button", { name: "Save published changes", exact: true })
      .click();
    await shop(page);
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
    if (partial)
      await page
        .getByRole("button", {
          name: "Increase Emerald Tailored Blazer quantity",
          exact: true,
        })
        .click();
    await page.getByRole("button", { name: "Continue to Checkout" }).click();
    await page
      .getByRole("button", { name: "Harare Demo Collection Hub", exact: false })
      .click();
    await page.getByRole("button", { name: "Review shipping & items" }).click();
    await page.getByRole("button", { name: "Place demo order" }).dblclick();
    await expect(
      page.getByRole("heading", { name: "Order details", exact: true }),
    ).toBeVisible();
    const orderId = (await page.locator(".order-number").innerText()).split(
      /\s/,
    )[0];
    await page.goto("/?demoTools=1");
    await studio(page);
    await page
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: "Products", exact: true })
      .click();
    await product
      .getByRole("button", { name: "Edit stock", exact: true })
      .click();
    await expect(
      page.getByLabel("Emerald Tailored Blazer Emerald M available quantity", {
        exact: true,
      }),
    ).toHaveValue(partial ? "6" : "7");
    await page.getByRole("button", { name: "Back to products" }).click();
    await page
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: "Orders", exact: true })
      .click();
    await page
      .locator(`[data-studio-order="${orderId}"] .studio-order-main`)
      .click();
    await expect(page.locator(".studio-detail-summary")).toContainText(
      "Awaiting confirmation",
    );
    await page
      .getByRole("button", { name: "Confirm available", exact: true })
      .dblclick();
    await page
      .getByRole("button", { name: "Ready for collection", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Show pickup code", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Collection PB-0001", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", { name: "Pickup QR for PB-0001" }),
    ).toBeVisible();
    await shop(page);
    await harness(page);
    await page
      .getByRole("button", { name: "Assign demo collector", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Simulate QR scan (demo)",
        exact: true,
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Back to demo profiles" }).click();
    await page
      .getByRole("button", { name: "Boutique Operations", exact: false })
      .click();
    await page
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: "Orders", exact: true })
      .click();
    await page.getByRole("button", { name: /Collection PB-0001/ }).click();
    await expect(
      page.getByRole("img", { name: "Pickup QR for PB-0001", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("img", { name: "Pickup QR for PB-0001", exact: true })
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `docs/verification/smarthandoff-qr-${width}${partial ? "-partial" : ""}.png`,
    });
    await shop(page);
    await harness(page);
    await page
      .getByRole("button", { name: "Simulate QR scan (demo)", exact: true })
      .click();
    if (partial) {
      await page
        .getByLabel("Accepted quantity for Emerald Tailored Blazer M")
        .fill("1");
      await page
        .getByLabel("Missing or damaged goods reason")
        .fill("One garment missing at collection");
    }
    await page.getByRole("checkbox").check();
    await page
      .getByRole("button", {
        name: "Verify accepted goods (demo)",
        exact: true,
      })
      .click();
    await expect(
      page.getByText("Awaiting retailer acknowledgment in Studio.", {
        exact: false,
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Back to demo profiles" }).click();
    await page
      .getByRole("button", { name: "Boutique Operations", exact: false })
      .click();
    await page
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: "Orders", exact: true })
      .click();
    await page.getByRole("button", { name: /Collection PB-0001/ }).click();
    await page
      .getByRole("button", { name: "Confirm handover", exact: true })
      .dblclick();
    await expect(
      page.getByRole("heading", {
        name: "Digital handover receipt",
        exact: true,
      }),
    ).toBeVisible();
    await page.screenshot({
      path: `docs/verification/smarthandoff-receipt-${width}${partial ? "-partial" : ""}.png`,
    });
    await page.reload();
    await expect(
      page.getByRole("heading", {
        name: "Digital handover receipt",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Confirm handover", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: "Products", exact: true })
      .click();
    await product
      .getByRole("button", { name: "Edit stock", exact: true })
      .click();
    await page
      .getByLabel("Stock entry", { exact: true })
      .selectOption("onHand");
    await expect(
      page.getByLabel("Emerald Tailored Blazer Emerald M on-hand stock", {
        exact: true,
      }),
    ).toHaveValue("7");
    await expect(
      page
        .getByLabel("Emerald Tailored Blazer Emerald M on-hand stock", {
          exact: true,
        })
        .locator(".."),
    ).toContainText(partial ? "1 reserved" : "0 reserved");
    await page.getByRole("button", { name: "Back to products" }).click();
    await shop(page);
    await page.getByRole("button", { name: "Me", exact: true }).click();
    await page
      .getByRole("button", { name: "My orders & collection QR", exact: false })
      .click();
    await page.getByRole("button", { name: new RegExp(orderId) }).click();
    await expect(page.locator("[data-order-status]")).toHaveText(
      partial ? "Partially collected by ShopSure" : "Collected by ShopSure",
    );
    await expect(
      page.getByText(
        partial
          ? "ShopSure received part of this group and is coordinating the outstanding items. Contact ShopSure support for help."
          : "Goods received by ShopSure. Packaging and shipping are pending.",
        { exact: true },
      ),
    ).toBeVisible();
    await page.screenshot({
      path: `docs/verification/smarthandoff-customer-${width}${partial ? "-partial" : ""}.png`,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
    expect(errors).toEqual([]);
  });
