import { test, expect } from "./fixtures/shared-demo.js";
test("Home stays painted during repeated category changes and currency switch persists", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Shop", exact: true }).waitFor();
  const frames = page.evaluate(
    () =>
      new Promise((resolve) => {
        const samples = [],
          start = performance.now();
        function sample() {
          const root = document.querySelector('[data-screen="home"]');
          samples.push({
            shell: !!root,
            logo: !!root?.querySelector('header img[alt="ShopSure"]'),
            products: root?.querySelectorAll("[data-product-id]").length || 0,
            opacity: root ? getComputedStyle(root).opacity : "0",
          });
          if (performance.now() - start < 1200) requestAnimationFrame(sample);
          else resolve(samples);
        }
        requestAnimationFrame(sample);
      }),
  );
  for (const name of [
    "Men",
    "Women",
    "Bags",
    "Shoes",
    "Jewelry",
    "Accessories",
  ])
    await page.getByRole("button", { name, exact: true }).click();
  for (const sample of await frames) {
    expect(sample.shell && sample.logo && sample.products > 0).toBeTruthy();
    expect(Number(sample.opacity)).toBe(1);
  }
  const icons = await page
    .locator("[data-fashion-icon]")
    .evaluateAll((nodes) =>
      nodes.map((n) => n.getAttribute("data-fashion-icon")),
    );
  expect(new Set(icons).size).toBe(6);
  await page.getByLabel("Display currency").selectOption("ZWG");
  await expect(page.locator(".product-price").first()).toContainText("ZiG");
  await expect(
    page.getByText("Illustrative conversion:", { exact: false }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Display currency")).toHaveValue("ZWG");
});
test("search, filters, full product view and measurement units work", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Shop", exact: true }).waitFor();
  await page.getByRole("button", { name: "Men", exact: true }).click();
  await page.getByText("Filters", { exact: true }).click();
  await page.getByLabel("Maximum price USD").fill("30");
  await expect(page.locator("[data-product-id]")).toHaveCount(1);
  await expect(page.locator("[data-product-id]")).toHaveAttribute(
    "data-product-id",
    "oversized-hoodie",
  );
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Search products", exact: true })
    .click();
  await page
    .getByRole("searchbox", { name: "Search products" })
    .fill("sky blue");
  await expect(page.locator("[data-product-id]")).toHaveCount(1);
  await page
    .getByRole("button", { name: "View Sky Blue Wrap Suit", exact: true })
    .click();
  await page
    .getByRole("button", { name: "View full image", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Zoom out" })).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Size Guide", exact: true }).click();
  await page.getByRole("button", { name: "in", exact: true }).click();
  await expect(
    page.getByRole("columnheader", { name: "in", exact: true }),
  ).toBeVisible();
});
test("guest checkout survives auth refresh, converts display only and completes a USD order", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Shop", exact: true }).waitFor();
  await page.getByLabel("Display currency").selectOption("ZAR");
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
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Log In", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Email or phone number" })
    .fill("demo@example.test");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("demo-only");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
  await page.getByLabel("Delivery town").selectOption("Gweru");
  await page
    .getByRole("button", { name: "Home delivery", exact: true })
    .click();
  await page.getByLabel("Service area").selectOption("outside");
  await page.getByRole("button", { name: "Review shipping & items" }).click();
  await expect(page.getByRole("alert")).toContainText("coverage");
  await page
    .getByRole("button", { name: "Pickup centre", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Gweru Demo Collection Hub", exact: false })
    .click();
  await expect(page.getByText("R 954.00", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Demo order currency: USD · $53.00.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Review shipping & items" }).click();
  await page.getByRole("button", { name: "Place demo order" }).click();
  await expect(
    page.getByRole("heading", { name: "Order details" }),
  ).toBeVisible();
});
test("forgot password is an honest functional demo request", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).waitFor();
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Log in / Sign up", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Forgot Password?", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Email or phone number" })
    .fill("demo@example.test");
  await page.getByRole("button", { name: "Request demo recovery" }).click();
  await expect(page.getByRole("status")).toContainText(
    "No email or SMS was sent",
  );
});
