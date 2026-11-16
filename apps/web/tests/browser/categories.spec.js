import { test, expect } from "./fixtures/shared-demo.js";
import { categories, products } from "../../src/data/catalog.js";

for (const [width, height] of [[360, 800], [375, 667], [390, 844], [412, 915]]) {
  test(`photographic categories at ${width}px retain navigation and collections`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto("/");
    await page.getByRole("button", { name: "Category", exact: true }).click();
    await expect(page.getByText("Find your fit", { exact: true })).toBeVisible();
    const cards = page.locator(".category-tile");
    await expect(cards).toHaveCount(6);
    await expect(cards.locator("img")).toHaveCount(6);
    for (const category of categories) {
      const card = page.getByRole("button", { name: `Shop ${category.label}`, exact: true });
      await card.scrollIntoViewIfNeeded();
      await expect(card.locator("img")).toHaveJSProperty("complete", true);
      await expect(card.locator("img")).not.toHaveJSProperty("naturalWidth", 0);
      const box = await card.boundingBox();
      const nav = await page.getByRole("navigation", { name: "Main navigation" }).boundingBox();
      expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
      await card.click();
      await expect(page.locator("[data-product-id]")).toHaveCount(products.filter(p => p.category === category.id).length);
      await page.goBack();
      await expect(page.getByRole("heading", { name: "Shop by category", exact: true })).toBeVisible();
    }
    await cards.last().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/verification/categories-bottom-${width}.png` });
    await cards.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/verification/categories-${width}.png` });
    await page.getByRole("button", { name: "Search", exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect(cards.first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-product-id]")).toHaveCount(products.filter(p => p.category === "Women").length);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    expect(errors).toEqual([]);
  });
}
