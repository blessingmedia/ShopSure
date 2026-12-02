import { test, expect } from "@playwright/test";
const cases = [
  ["Welcome", /Start shopping/],
  ["Sign in", /^Password$/i],
  ["Shop", /Search products/],
  ["Search", /Find your next look/],
  ["Categories", /Shop by category/],
  ["Trends", /Trending styles/],
  ["Empty catalogue", /No styles found/],
  ["Product details", /Size|One Size|Add to bag/i],
  ["Empty bag", /Your next favorite is waiting/],
  ["Populated bag", /Continue to checkout/],
  ["Checkout", /Checkout/],
  ["Guest profile", /Sign in/i],
  ["Customer profile", /Tariro Moyo/],
  ["Wishlist", /Save something you love/],
  ["Orders", /My orders/],
  ["Account", /Account details/],
  ["Preferences", /Preferences/],
  ["Notifications", /Notifications/],
  ["Support", /How can we help/],
  ["Shop with a Look", /The Emerald Edit|outfit/i],
  ["Visual search (guest)", /Keep your shopping going/],
  ["Visual search", /Find your inspiration/],
  ["Try on (guest)", /Keep your shopping going/],
  ["Try on", /Demo style board/],
  ["Studio", /Your store, at a glance/],
  ["Listing", /Create product/],
  ["Store settings", /Storefront details/],
  ["Collections", /Collections/],
  ["Courier workspace", /Courier|On duty/],
  ["Collect workspace", /Collect/],
];
for (const [scenario, expected] of cases) {
  test(scenario, async ({ page }, info) => {
    const crashes = [];
    const externalApi = [];
    const textNodeErrors = [];
    page.on("console", message => {
      if (message.type() === "error" && /Unexpected text node|Invalid prop.*onLayout|non-boolean attribute/i.test(message.text()))
        textNodeErrors.push(message.text());
    });
    page.on("pageerror", error => crashes.push(error.message));
    await page.route("**/api/**", route => {
      externalApi.push(route.request().url());
      return route.abort();
    });
    await page.goto("/screen-lab");
    await expect(page.getByRole("heading", { name: "Screen Lab" })).toBeVisible();
    await page.getByRole("button", { name: scenario, exact: true }).click();
    await expect(page.getByRole("heading", { name: "Screen Lab" })).not.toBeVisible();
    await expect(page.getByText(expected).filter({ visible: true }).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    if (scenario === "Shop") {
      const overlay = page.getByTestId("customer-navigation");
      const card = overlay.getByRole("tablist").locator("..");
      await expect(overlay).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(overlay).toHaveCSS("pointer-events", "none");
      await expect(card).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      const scrollBottom = await page.getByText("Men Picks", { exact: true }).evaluate((heading) => {
        for (let ancestor = heading.parentElement; ancestor; ancestor = ancestor.parentElement) {
          if (["auto", "scroll"].includes(getComputedStyle(ancestor).overflowY)) {
            return ancestor.getBoundingClientRect().bottom;
          }
        }
        throw Error("Could not find the Shop scroll container");
      });
      const cardBounds = await card.boundingBox();
      expect(scrollBottom).toBeGreaterThan(cardBounds.y + cardBounds.height);
    }
    if (scenario === "Populated bag") {
      const footer = await page.getByTestId("screen-footer").boundingBox();
      const overlay = await page.getByTestId("customer-navigation").boundingBox();
      expect(footer.y + footer.height).toBeLessThanOrEqual(overlay.y + 1);
      await page.getByRole("button", { name: "Increase quantity", exact: true }).click();
      await expect(page.getByText("My bag (2)", { exact: true })).toBeVisible();
    }
    await page.screenshot({ path: info.outputPath("screen.png"), animations: "disabled" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(externalApi).toEqual([]);
    expect(crashes).toEqual([]);
    expect(textNodeErrors).toEqual([]);
  });
}
