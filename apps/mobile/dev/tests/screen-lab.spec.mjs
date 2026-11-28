import { test, expect } from "@playwright/test";
const cases = [
  ["Welcome", /Start shopping/],
  ["Sign in", /Password/],
  ["Shop", /Shop/],
  ["Categories", /Shop by category/],
  ["Trends", /Trending styles/],
  ["Empty catalogue", /No styles found/],
  ["Product details", /Size|One Size|Add to bag/i],
  ["Empty bag", /Your next favorite is waiting/],
  ["Populated bag", /Continue to checkout/],
  ["Checkout", /Checkout/],
  ["Guest profile", /Sign in/i],
  ["Customer profile", /Tariro Demo/],
  ["Orders", /My orders/],
  ["Account", /Account details/],
  ["Preferences", /Preferences/],
  ["Notifications", /Notifications/],
  ["Support", /How can we help/],
  ["Shop with a Look", /The Emerald Edit|outfit/i],
  ["Visual search", /Find your inspiration/],
  ["Try on", /Try It On Me/],
  ["Studio", /Retailer Studio/],
  ["Listing", /Create product/],
  ["Store settings", /Store settings/],
  ["Collections", /Collections/],
  ["Courier workspace", /Courier|On duty/],
  ["Collect workspace", /Collect/],
];
for (const [scenario, expected] of cases) {
  test(scenario, async ({ page }, info) => {
    const crashes = [];
    const externalApi = [];
    page.on("pageerror", error => crashes.push(error.message));
    await page.route("**/api/**", route => {
      externalApi.push(route.request().url());
      return route.abort();
    });
    await page.goto("/screen-lab");
    await expect(page.getByRole("heading", { name: "Screen Lab" })).toBeVisible();
    await page.getByRole("button", { name: scenario, exact: true }).click();
    await expect(page.getByRole("heading", { name: "Screen Lab" })).not.toBeVisible();
    await expect(page.locator("body")).toContainText(expected);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    if (scenario === "Populated bag") {
      await page.getByRole("button", { name: "Increase quantity", exact: true }).click();
      await expect(page.getByText("My bag (2)", { exact: true })).toBeVisible();
    }
    await page.screenshot({ path: info.outputPath("screen.png"), animations: "disabled" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(externalApi).toEqual([]);
    expect(crashes).toEqual([]);
  });
}
