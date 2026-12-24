import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
// Contract fixtures exist ONLY in browser interception, never the application.
const product = {
  id: "00000000-0000-4000-8000-000000000001", name: "Cotton tee",
  price_minor: 725, image_key: "fixture-cotton-tee", variants: [
    { id: "00000000-0000-4000-8000-000000000002", size: "M", colour: "Emerald", inStock: true },
    { id: "00000000-0000-4000-8000-000000000003", size: "L", colour: "Black", inStock: false },
  ],
};
test("public catalogue, guest boundaries and persisted delivery preference", async ({ page }, info) => {
  const forbidden = [], errors = [];
  const customer = {
    id: "00000000-0000-4000-8000-000000000010",
    name: "QA Shopper",
    email: "shopper@example.test",
    emailVerified: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
  let signedIn = false;
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", message => {
    if (message.type() === "error" && message.text().includes("Unexpected text node"))
      errors.push(message.text());
  });
  await page.route("**/media/fixture-cotton-tee/**", (route) => route.fulfill({
    contentType: "image/webp",
    path: fileURLToPath(new URL("../../assets/clean-shirt.webp", import.meta.url)),
  }));
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url()), path = url.pathname;
    const json = (status, body) => route.fulfill({ status, json: body });
    if (path === "/api/exchange-rate") return json(200, { baseCurrency: "USD", displayCurrency: "ZWG", effectiveRate: null, rateVersion: null, effectiveAt: null, availability: "unavailable", sourceFresh: false, paymentAvailable: false });
    if (path === "/api/me") return signedIn ? json(200, { role: "customer" }) : json(401, { code: "unauthorized" });
    if (path === "/api/auth/sign-in/email" && route.request().method() === "POST") {
      signedIn = true;
      return json(200, { user: customer });
    }
    if (signedIn && (path === "/api/cart" || path === "/api/orders")) return json(200, []);
    if (path === "/api/auth/registration") return json(200, { enabled: false });
    if (path === "/api/catalogue/categories") return json(200, ["Men"]);
    if (path === "/api/catalogue" && route.request().method() === "GET") {
      const q = url.searchParams.get("query");
      const category = url.searchParams.get("category");
      return json(200, (!category || category === "Men") && (!q || product.name.toLowerCase().includes(q.toLowerCase())) ? [product] : []);
    }
    if (path === "/api/catalogue/" + product.id) return json(200, product);
    forbidden.push(route.request().method() + " " + path);
    return json(401, { code: "unauthorized" });
  });
  const focusedScreen = page.locator(":not([inert], [inert] *)");
  const visible = text => page.getByText(text, { exact: true }).and(focusedScreen).filter({ visible: true }).first();
  const button = name => page.getByRole("button", { name, exact: true }).and(focusedScreen).filter({ visible: true }).first();
  const tab = name => page.getByRole("tab", { name, exact: true }).and(focusedScreen).filter({ visible: true }).first();
  const snap = async name => {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.screenshot({ path: info.outputPath(name + ".png"), animations: "disabled" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  };
  await page.goto("/");
  await expect(visible("Cotton tee")).toBeVisible();
  await snap("guest-home");
  await expect(visible("US$7.25")).toBeVisible();
  await button("Display currency").click();
  await expect(button("ZiG")).toBeDisabled();
  await expect(visible("ZiG pricing is not available yet.")).toBeVisible();
  await snap("currency");
  await button("USD").click();
  await expect(visible("US$7.25")).toBeVisible();
  await expect(button("Change delivery location")).toHaveCount(0);
  await tab("Me").click();
  await button("Preferences").click();
  const unselectedTownColour = await button("Norton").evaluate(
    (button) => getComputedStyle(button).backgroundColor,
  );
  await button("Norton").click();
  await button("Done").click();
  await expect(button("Preferences")).toBeVisible();
  await page.reload();
  await button("Preferences").click();
  await expect(button("Norton")).not.toHaveCSS("background-color", unselectedTownColour);
  await page.goto("/");
  await expect(visible("US$7.25")).toBeVisible();
  await page.goto("/categories");
  await expect(visible("Shop by style")).toBeVisible();
  await button("Men").click();
  await expect(visible("Cotton tee")).toBeVisible();
  await page.goto("/trends");
  await expect(button("View Cotton tee")).toBeVisible();
  await expect(visible("Cotton tee")).toBeVisible();
  await page.goto("/");
  await expect(tab("Shop")).toBeVisible();
  await button("Search products").click();
  await page.getByRole("textbox", { name: "Search products", exact: true }).fill("Cotton");
  await expect(visible("Cotton tee")).toBeVisible();
  await page.getByRole("button", { name: /Cotton tee, US\$7.25/ }).filter({ visible: true }).first().click();
  await button("Emerald").click();
  await expect(button("M")).toBeVisible();
  await expect(button("L")).toBeDisabled();
  await snap("product");
  await button("Save to wishlist").click();
  await expect(visible("Welcome back.")).toBeVisible();
  await expect(page.getByRole("button",{name:"Continue with Google"})).toHaveCount(0);
      await expect(page.getByText("Social sign-in is not available in this build.",{exact:true})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Continue with Apple"})).toHaveCount(0);
  const password = page.getByLabel("Password", { exact: true });
  await expect(password).toHaveJSProperty("type", "password");
  await button("Show password").click();
  await expect(password).toHaveJSProperty("type", "text");
  await button("Hide password").click();
  await expect(password).toHaveJSProperty("type", "password");
  await snap("sign-in");
  await button("Keep browsing").click();
  await button("M").click();
  await button("Add to bag").click();
  await expect(visible("Welcome back.")).toBeVisible();
  await button("Keep browsing").click();
  await page.goto("/bag");
  await expect(visible("Your next favorite is waiting.")).toBeVisible();
  await expect(visible("Discover your style")).toBeVisible();
  await expect(button("Men")).toBeVisible();
  await button("Explore Shop").click();
  await expect(visible("Cotton tee")).toBeVisible();
  await page.goto("/bag");
  await button("Sign in to view your bag").click();
  await expect(visible("Welcome back.")).toBeVisible();
  await button("Keep browsing").click();
  await page.goto("/checkout");
  await expect(button("Sign in to continue")).toBeVisible();
  await page.goto("/notifications");
  await expect(button("Sign in to continue")).toBeVisible();
  await page.goto("/orders");
  await expect(button("Sign in to continue")).toBeVisible();
  await page.goto("/");
  await expect(button("Image search")).toHaveCount(0);
  await page.goto("/visual-search");
  await expect(page).toHaveURL(/\/search$/);
  await page.goto("/bag");
  const signInDialog = page.getByRole("dialog");
  await button("Sign in to view your bag").click();
  await expect(signInDialog.getByText("Welcome back.", { exact: true })).toBeVisible();
  await signInDialog.getByRole("button", { name: "Keep browsing", exact: true }).click();
  await expect(button("Sign in to view your bag")).toBeVisible();
  await button("Sign in to view your bag").click();
  await signInDialog.getByLabel("Email", { exact: true }).fill(customer.email);
  await signInDialog.getByLabel("Password", { exact: true }).fill("browser-fixture-only");
  await signInDialog.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(button("Sign in to view your bag")).toHaveCount(0);
  await expect(page).toHaveURL(/\/bag$/);
  expect(forbidden).toEqual([]);
  expect(errors).toEqual([]);
});
