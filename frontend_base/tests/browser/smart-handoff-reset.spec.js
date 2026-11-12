import { test, expect } from "./fixtures/shared-demo.js";
test.setTimeout(120000);
async function snapshot(page) {
  return page.evaluate(async () =>
    (await import("/src/studio/persistence.js")).readStudioSnapshot(),
  );
}
async function resetFixture(page) {
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Store", exact: true })
    .click();
  await page
    .getByRole("button", { name: "ShopSure review status", exact: false })
    .click();
  await page.getByText("Development catalog fixture", { exact: true }).click();
  await page
    .getByRole("button", { name: "Reset Studio catalog fixture", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm catalog reset", exact: true })
    .click();
}
test("development catalog reset retains the shared schema and cannot erase a purchase or reservation", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?demoTools=1");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Boutique Operations", exact: false })
    .click();
  const before = await snapshot(page);
  await resetFixture(page);
  await expect
    .poll(async () => (await snapshot(page)).smartHandoffVersion)
    .toBe(1);
  expect((await snapshot(page)).orders.map((o) => o.id)).toEqual(
    before.orders.map((o) => o.id),
  );
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await page
    .getByRole("button", { name: "Switch to Shopping", exact: false })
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
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await page.getByRole("button", { name: "Continue to Checkout" }).click();
  await page
    .getByRole("button", { name: "Harare Demo Collection Hub", exact: false })
    .click();
  await page.getByRole("button", { name: "Review shipping & items" }).click();
  await page.getByRole("button", { name: "Place demo order" }).click();
  await expect(
    page.getByRole("heading", { name: "Order details" }),
  ).toBeVisible();
  const purchased = await snapshot(page);
  await page.goto("/?demoTools=1");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: "My Studio", exact: true }).click();
  await resetFixture(page);
  await expect(page.getByRole("alert")).toContainText(
    "Catalog reset is unavailable",
  );
  const retained = await snapshot(page);
  expect(retained.orders).toEqual(purchased.orders);
  expect(retained.reservations).toEqual(purchased.reservations);
  expect(retained.catalog).toEqual(purchased.catalog);
  expect(errors).toEqual([]);
});
