import { test, expect } from "@playwright/test";

const id = "00000000-0000-4000-8000-000000000001";
const variant = "00000000-0000-4000-8000-000000000002";
const orderId = "00000000-0000-4000-8000-000000000003";
const product = { id, name: "Cotton tee", price_minor: 725, image_key: null,
  variants: [{ id: variant, size: "M", colour: "Emerald", inStock: true }] };
const line = { variant_id: variant, name: product.name, size: "M", colour: "Emerald", quantity: 2, unit_minor: 725 };
const pickup_site = { id: "centre", name: "Town Collection" };
const preview = { currency: "USD", subtotal_minor: 1450, pickup_site, items: [line] };

function controls(page, info) {
  const visible = text => page.getByText(text, { exact: true }).filter({ visible: true }).first();
  const button = name => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
  const open = () => button("Display currency").click();
  const snap = async name => {
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 2000))]).then(() => undefined));
    await page.screenshot({ path: info.outputPath(name + ".png"), animations: "disabled" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  };
  const scenario = async (name, version) => {
    await open();
    await button(name).click();
    if (version) await expect(visible("Fixture version: lab-" + version)).toBeVisible();
    await button("Done").click();
  };
  return { visible, button, open, snap, scenario };
}
async function intercept(page, guest) {
  const calls = [];
  let quotes = 0, confirmations = 0;
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    const body = route.request().postDataJSON();
    calls.push({ path, method, body });
    const json = (status, body) => route.fulfill({ status, json: body });
    if (path === "/api/me") return guest ? json(401, { code: "unauthorized" }) : json(200, { role: "customer", pilot_checkout: true });
    if (path === "/api/catalogue") return json(200, [product]);
    if (path === "/api/catalogue/" + id) return json(200, product);
    if (!guest && path === "/api/cart" && method === "GET") return json(200, [line]);
    if (!guest && path === "/api/checkout/preview") return json(200, preview);
    if (!guest && path === "/api/orders") return json(200, [{ id: orderId, status: "pilot_confirmed", total_minor: 1450 }]);
    if (!guest && path === "/api/checkout/pilot/quote" && method === "POST") {
      quotes++;
      return json(200, { ...preview, recipient: body, shipping_minor: quotes === 1 ? 0 : 100, total_minor: quotes === 1 ? 1450 : 1550,
        quote_id: "fixture-quote-" + quotes, expires_at: Date.now() + 60000, quote_signature: "fixture-signature-" + quotes });
    }
    if (!guest && path === "/api/checkout/pilot/confirm" && method === "POST") {
      confirmations++;
      if (confirmations === 1) return json(409, { code: "pilot_quote_expired" });
      return json(200, { ...preview, id: orderId, recipient: body.details, shipping_minor: 100, total_minor: 1550 });
    }
    return json(403, { code: "forbidden_fixture_request" });
  });
  return calls;
}

test("guest display preference, rate version, offline failure and recovery", async ({ page }, info) => {
  const calls = await intercept(page, true);
  const { visible, button, open, snap, scenario } = controls(page, info);
  await page.goto("/");
  await expect(visible("US$7.25")).toBeVisible();
  await snap("01-before-usd");
  await open();
  await expect(button("ZiG")).toBeEnabled();
  await snap("02-currency-options");
  await button("ZiG").click();
  await expect(visible("≈ ZiG 290.00")).toBeVisible();
  await snap("03-zig");
  await scenario("Updated 45.489", "updated");
  await expect(visible("≈ ZiG 329.80")).toBeVisible();
  await scenario("Manual 50", "manual");
  await expect(visible("≈ ZiG 362.50")).toBeVisible();
  await page.reload();
  await expect(visible("≈ ZiG 362.50")).toBeVisible();
  await scenario("Source failure");
  await expect(visible("ZiG estimates · Last known rate")).toBeVisible();
  await expect(visible("≈ ZiG 362.50")).toBeVisible();
  await snap("04-source-failure");
  await scenario("Stale rate", "stale");
  await expect(visible("≈ ZiG 290.00")).toBeVisible();
  await scenario("No display rate");
  await expect(visible("US$7.25")).toBeVisible();
  await expect(visible("ZiG pricing unavailable · Showing USD")).toBeVisible();
  await scenario("Automatic 40", "automatic");
  await expect(visible("≈ ZiG 290.00")).toBeVisible();
  await page.getByRole("button", { name: /Cotton tee, ≈ ZiG 290\.00/ }).filter({ visible: true }).first().click();
  await expect(visible("≈ ZiG 290.00")).toBeVisible();
  await snap("05-product");
  expect(calls.every(call => call.method === "GET" && (call.path === "/api/me" || call.path.startsWith("/api/catalogue")))).toBe(true);
});

test("authenticated bag estimates, immutable historic total and expired signed quote", async ({ page }, info) => {
  const calls = await intercept(page, false);
  const { visible, button, open, snap, scenario } = controls(page, info);
  await page.goto("/");
  await expect(visible("US$7.25")).toBeVisible();
  await open();
  await button("ZiG").click();
  await expect(visible("≈ ZiG 290.00")).toBeVisible();
  await page.goto("/bag");
  await expect(visible("≈ ZiG 580.00")).toBeVisible();
  await snap("01-bag");
  await scenario("ZiG quotation unavailable", "quote-unavailable");
  await page.goto("/orders");
  await expect(visible("US$14.50")).toBeVisible();
  await snap("02-history");
  await page.goto("/checkout");
  await expect(visible("ZiG quotation is not available. Review the confirmed USD quote before continuing.")).toBeVisible();
  await page.getByLabel("Recipient name", { exact: true }).fill("Fixture customer");
  await page.getByLabel("Contact phone", { exact: true }).fill("+263771234567");
  await button("Review quote").click();
  await expect(visible("Total US$14.50")).toBeVisible();
  await snap("03-original-quote");
  await button("Confirm pilot order").click();
  await expect(visible("Your quote expired. Request a new quote and review the updated total.")).toBeVisible();
  await button("Review quote").click();
  await expect(visible("Total US$15.50")).toBeVisible();
  await snap("04-requoted");
  expect(calls.filter(call => call.path === "/api/checkout/pilot/confirm")).toHaveLength(1);
  await button("Confirm pilot order").click();
  await expect(visible("Pilot order confirmed")).toBeVisible();
  const confirms = calls.filter(call => call.path === "/api/checkout/pilot/confirm");
  expect(confirms.map(call => call.body.quote_id)).toEqual(["fixture-quote-1", "fixture-quote-2"]);
  expect(confirms.every(call => !("total_minor" in call.body) && !("currency" in call.body))).toBe(true);
  expect(calls.some(call => call.path === "/api/cart" && call.method !== "GET")).toBe(false);
});
