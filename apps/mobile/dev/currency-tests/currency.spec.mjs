import { test, expect } from "@playwright/test";
import { convertMinor } from "../../../../packages/core/domain/exchange-rate.js";

const id = "00000000-0000-4000-8000-000000000001";
const variant = "00000000-0000-4000-8000-000000000002";
const orderId = "00000000-0000-4000-8000-000000000003";
const product = { id, name: "Cotton tee", price_minor: 725, image_key: null,
  variants: [{ id: variant, size: "M", colour: "Emerald", inStock: true }] };
const line = { variant_id: variant, name: product.name, size: "M", colour: "Emerald", quantity: 2, unit_minor: 725 };
const pickup_site = { id: "centre", name: "Town Collection" };
const preview = { currency: "USD", subtotal_minor: 1450, pickup_site, items: [line] };
const version = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const rateBody = (value, v, availability = "available") => ({
  baseCurrency: "USD", displayCurrency: "ZWG", effectiveRate: value,
  rateVersion: value ? version(v) : null, effectiveAt: value ? "2026-11-27T10:00:00.000Z" : null,
  availability, sourceFresh: availability === "available", paymentAvailable: false,
});

function controls(page, info) {
  const visible = text => page.getByText(text, { exact: true }).filter({ visible: true }).first();
  const button = name => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
  const open = () => button("Display currency").click();
  const snap = async name => {
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 2000))]).then(() => undefined));
    await page.screenshot({ path: info.outputPath(name + ".png"), animations: "disabled" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  };
  async function refresh(checkDetails) {
    const response = page.waitForResponse(r => new URL(r.url()).pathname === "/api/exchange-rate");
    await open();
    await response;
    if (checkDetails) await checkDetails();
    await button("Done").click();
  }
  return { visible, button, open, snap, refresh };
}
async function intercept(page, guest) {
  const calls = [];
  let rate = rateBody("40.00000000", 40), fail = false, quotes = 0, confirmations = 0;
  const saved = new Map();
  const historical = { id: orderId, status: "pilot_confirmed", currency: "ZWG", total_minor: 58000, subtotal_minor: 58000, shipping_minor: 0,
    items: [{ ...line, unit_minor: 29000, line_minor: 58000 }], rate_version: version(40) };
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname, method = route.request().method();
    const body = route.request().postDataJSON();
    calls.push({ path, method, body });
    const json = (status, body) => route.fulfill({ status, json: body });
    if (path === "/api/exchange-rate") return fail ? json(503, { code: "unavailable" }) : json(200, rate);
    if (path === "/api/me") return guest ? json(401, { code: "unauthorized" }) : json(200, { role: "customer", pilot_checkout: true, pilot_retailer: true });
    if (path === "/api/catalogue") return json(200, [product]);
    if (path === "/api/catalogue/" + id) return json(200, product);
    if (!guest && path === "/api/retailer/application") return json(200, {
      id: version(4), revision: version(5), shop_name: "Fixture shop", status: "approved",
    });
    if (!guest && path === "/api/retailer/products") return json(200, [{id, name: product.name, base_minor: 500, active: true, variants: [], photo_keys: []}]);
    if (!guest && path === "/api/cart" && method === "GET") return json(200, [line]);
    if (!guest && path === "/api/checkout/preview") return json(200, preview);
    if (!guest && path === "/api/orders") return json(200, [historical]);
    if (!guest && path === "/api/orders/" + orderId) return json(200, historical);
    if (!guest && path === "/api/checkout/pilot/quote" && method === "POST") {
      const zig = body.currency === "ZWG";
      if (zig && rate.availability !== "available") return json(409, { code: "pilot_zwg_unavailable" });
      quotes++;
      const unit = zig ? convertMinor(line.unit_minor, rate.effectiveRate) : line.unit_minor;
      const recipient = zig ? body.details : body;
      const delivery = recipient.method === "delivery";
      const longerRoute = delivery && recipient.address.area === "Outer Fixture Area";
      const usdShipping = delivery ? (longerRoute ? 460 : 240) : (quotes === 1 ? 0 : 100);
      const shipping = zig ? convertMinor(usdShipping, rate.effectiveRate) : usdShipping;
      const amount = { ...preview, currency: zig ? "ZWG" : "USD", recipient,
        ...(delivery && { pickup_site: null, delivery_distance_m: longerRoute ? 25800 : 12500 }),
        items: [{ ...line, unit_minor: unit, line_minor: unit * line.quantity }],
        subtotal_minor: unit * line.quantity, shipping_minor: shipping, total_minor: unit * line.quantity + shipping,
        ...(zig && { rate_version: rate.rateVersion, effective_rate: rate.effectiveRate,
          canonical_usd: {currency:"USD", items:[{variant_id:variant,unit_minor:725,quantity:2,line_minor:1450}], subtotal_minor:1450, shipping_minor:usdShipping, total_minor:1450 + usdShipping} }),
        quote_id: version(100 + quotes), expires_at: Date.now() + 300000, quote_signature: String(quotes).padStart(64, "0") };
      saved.set(amount.quote_id, amount);
      return json(200, amount);
    }
    if (!guest && path === "/api/checkout/pilot/confirm" && method === "POST") {
      confirmations++;
      if (confirmations === 1) return json(409, { code: "pilot_quote_expired" });
      if (confirmations === 2) return json(503, { code: "unavailable" });
      const prior = saved.get(body.quote_id);
      if (!prior || body.quote_signature !== prior.quote_signature || body.expires_at !== prior.expires_at ||
          body.idempotency_key !== prior.quote_id) return json(409, { code: "pilot_checkout_conflict" });
      return json(200, { ...prior, id: orderId });
    }
    return json(403, { code: "forbidden_fixture_request" });
  });
  return { calls, setRate(value) { rate = value; fail = false; }, failRate() { fail = true; } };
}

test("guest preference, real response contract, updates, stale/offline and recovery", async ({ page }, info) => {
  const api = await intercept(page, true);
  const { visible, button, open, snap, refresh } = controls(page, info);
  await page.goto("/");
  await expect(visible("US$7.25")).toBeVisible();
  await snap("01-before-usd");
  await open();
  await expect(button("ZiG")).toBeEnabled();
  await expect(page.getByText(/simulated rates|Automatic 40|Manual 50|ZiG display estimates|Checkout currency confirmed separately/i)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Refresh rates", exact: true })).toHaveCount(0);
  await snap("02-currency-options");
  await button("ZiG").click();
  await expect(visible("ZiG 290.00")).toBeVisible();
  await expect(page.getByText(/≈|ZiG prices may be out of date/)).toHaveCount(0);
  await snap("03-zig");
  api.setRate(rateBody("45.48900000", 45)); await refresh();
  await expect(visible("ZiG 329.80")).toBeVisible();
  api.setRate(rateBody("50.00000000", 50)); await refresh();
  await expect(visible("ZiG 362.50")).toBeVisible();
  await page.reload();
  await expect(visible("ZiG 362.50")).toBeVisible();
  api.failRate();
  await refresh(() => expect(visible("ZiG prices may be out of date.")).toBeVisible());
  await expect(visible("ZiG 362.50")).toBeVisible();
  await snap("04-source-failure");
  api.setRate(rateBody("40.00000000", 40, "stale")); await refresh();
  await expect(visible("ZiG 290.00")).toBeVisible();
  api.setRate(rateBody(null, 0, "unavailable")); await refresh();
  await expect(visible("US$7.25")).toBeVisible();
  await open();
  await expect(button("ZiG")).toBeDisabled();
  await expect(visible("ZiG pricing is not available yet.")).toBeVisible();
  await button("Done").click();
  api.setRate(rateBody("40.00000000", 40)); await refresh();
  await expect(visible("ZiG 290.00")).toBeVisible();
  await page.getByRole("button", { name: /Cotton tee, ZiG 290\.00/ }).filter({ visible: true }).first().click();
  await expect(visible("ZiG 290.00")).toBeVisible();
  await snap("05-product");
  expect(api.calls.every(call => call.method === "GET" && (["/api/me", "/api/exchange-rate"].includes(call.path) || call.path.startsWith("/api/catalogue")))).toBe(true);
});

test("authenticated bag, immutable ZiG history, signed expiry, uncertain retry and USD fallback", async ({ page }, info) => {
  const api = await intercept(page, false);
  const { visible, button, open, snap } = controls(page, info);
  await page.goto("/");
  await expect(visible("US$7.25")).toBeVisible();
  await open(); await button("ZiG").click();
  await expect(visible("ZiG 290.00")).toBeVisible();
  await page.goto("/bag");
  await expect(visible("ZiG 580.00")).toBeVisible();
  await snap("01-bag");
  await page.goto("/pilot-studio");
  await expect(visible("Approved retailer")).toBeVisible();
  await page.getByRole("tab", { name: "Products", exact: true }).click();
  await button("Manage Cotton tee").click();
  await expect(visible("Retailer base price: US$5.00")).toBeVisible();
  await expect(visible("US$7.25")).toBeVisible();
  await expect(visible("ZiG 290.00")).toBeVisible();
  await snap("01b-retailer-preview");
  api.setRate(rateBody("45.48900000", 45));
  await page.goto("/orders");
  await expect(visible("ZiG 580.00")).toBeVisible();
  await snap("02-history");
  await button("View order " + orderId.slice(0, 8)).click();
  await expect(visible("Items ZiG 580.00")).toBeVisible();
  await snap("02b-history-detail");
  await page.goto("/checkout");
  await expect(button("ZiG")).toBeEnabled();
  await page.getByLabel("Recipient name", { exact: true }).fill("Fixture customer");
  await page.getByLabel("Contact phone", { exact: true }).fill("+263771234567");
  await button("Review quote").click();
  await expect(page.getByTestId("price-total")).toContainText("ZiG 659.60");
  await snap("03-original-quote");
  await button("Confirm order").click();
  await expect(visible("Your quote expired. Request a new quote and review the updated total.")).toBeVisible();
  await expect(button("ZiG")).toBeEnabled();
  // Server refuses the now unavailable ZWG request, even if the client cached availability.
  api.setRate(rateBody("50.00000000", 50, "stale"));
  await button("Review quote").click();
  await expect(visible("ZiG quotation is unavailable. Choose USD and request a fresh quote.")).toBeVisible();
  await button("USD").click();
  await button("Review quote").click();
  await expect(page.getByTestId("price-total")).toContainText("US$15.50");
  await snap("04-requoted-usd");
  expect(api.calls.filter(call => call.path === "/api/checkout/pilot/confirm")).toHaveLength(1);
  await button("Confirm order").click();
  await expect(button("Retry confirmation")).toBeVisible();
  await button("Retry confirmation").click();
  await expect(visible("Order confirmed")).toBeVisible();
  const confirms = api.calls.filter(call => call.path === "/api/checkout/pilot/confirm");
  expect(confirms).toHaveLength(3);
  expect(confirms[1].body).toEqual(confirms[2].body);
  expect(confirms.every(call => !("total_minor" in call.body) && !("currency" in call.body))).toBe(true);
  const requests = api.calls.filter(call => call.path === "/api/checkout/pilot/quote");
  expect(requests[0].body).toMatchObject({currency:"ZWG", details:{method:"pickup"}});
  expect(requests.at(-1).body).not.toHaveProperty("currency");
  expect(api.calls.some(call => call.path === "/api/cart" && call.method !== "GET")).toBe(false);
});

test("delivery review uses the server distance and shipping for the current address", async ({ page }, info) => {
  const { calls } = await intercept(page, false);
  const { button, snap } = controls(page, info);
  const field = (name) => page.getByLabel(name, { exact: true });
  const routeDistance = page.getByTestId("price-quoted-route-distance");
  await page.goto("/checkout");
  await button("Delivery").click();
  await field("Recipient name").fill("Fixture customer");
  await field("Contact phone").fill("0000000000");
  await field("Town").fill("Gweru");
  await field("Area or suburb").fill("Fixture Area");
  await field("Street address").fill("12 Fixture Street");
  await button("Review quote").click();
  await expect(routeDistance).toContainText("12.5 km");
  await expect(page.getByTestId("price-shipping")).toContainText("US$2.40");
  await expect(page.getByTestId("price-total")).toContainText("US$16.90");

  await button("Edit details").click();
  await expect(routeDistance).toHaveCount(0);
  await field("Area or suburb").fill("Outer Fixture Area");
  await button("Review quote").click();
  await expect(routeDistance).toContainText("25.8 km");
  await expect(page.getByTestId("price-shipping")).toContainText("US$4.60");
  await expect(page.getByTestId("price-total")).toContainText("US$19.10");
  await snap("delivery-distance-review");
  const quoteRequests = calls.filter(({ path }) => path === "/api/checkout/pilot/quote");
  expect(quoteRequests.map(({ body }) => body.address.area)).toEqual(["Fixture Area", "Outer Fixture Area"]);
  expect(quoteRequests.every(({ body }) => !("delivery_distance_m" in body) && !("shipping_minor" in body))).toBe(true);
  expect(calls.some(({ path }) => path === "/api/checkout/pilot/confirm")).toBe(false);
});
