import { test, expect } from "./fixtures/shared-demo.js";
async function home(page) {
  await page.goto("/?demoTools=1");
  await page.getByRole("button", { name: "Shop", exact: true }).waitFor();
}
async function addBlazer(page) {
  await page
    .getByRole("button", {
      name: "Add Emerald Tailored Blazer to cart",
      exact: true,
    })
    .click();
  const sheet = page.getByRole("dialog", { name: "Choose your fit" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Confirm variant" }).click();
  await expect(sheet.getByRole("alert")).toContainText("size");
  await sheet.getByRole("button", { name: "M", exact: true }).click();
  await sheet.getByRole("button", { name: "Confirm variant" }).click();
  await expect(sheet).toBeHidden();
}
async function login(page) {
  await page
    .getByRole("textbox", { name: "Email or phone number" })
    .fill("demo@example.test");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("demo-only");
  await page.getByRole("button", { name: "Log In", exact: true }).click();
}
async function access(page, role) {
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page.getByRole("button", { name: role, exact: false }).click();
}
test("A C D E: required variant, cart persistence, auth gate, quotation and truthful pending order tracking", async ({
  page,
}) => {
  await home(page);
  await addBlazer(page);
  await page.reload();
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await expect(page.getByText("Emerald · M", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit size / color" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "S", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm variant" }).click();
  await page.getByRole("button", { name: "Continue to Checkout" }).click();
  await expect(
    page.getByText("Sign in or create a customer demo account", {
      exact: false,
    }),
  ).toBeVisible();
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Delivery & collection" }),
  ).toBeVisible();
  await page.getByLabel("Delivery town").selectOption("Norton");
  await expect(page.getByText("$1.16", { exact: true }).first()).toBeVisible();
  await page.getByLabel("Delivery town").selectOption("Gweru");
  await expect(page.getByText("276 km", { exact: false })).toBeVisible();
  await expect(page.getByText("$8.00", { exact: true }).first()).toBeVisible();
  await page
    .getByRole("button", { name: "Gweru Demo Collection Hub", exact: false })
    .click();
  await page.getByRole("button", { name: "Review shipping & items" }).click();
  await page.getByRole("button", { name: "Place demo order" }).click();
  await expect(
    page.getByRole("heading", { name: "Order details" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your collection QR", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Demo controls: advance status" }),
  ).toHaveCount(0);
  await expect(page.locator("[data-order-status]")).toHaveText("Placed");
  await expect(
    page.getByRole("button", { name: "Contact ShopSure support", exact: true }),
  ).toBeVisible();
});
test("B: outfit requires every sized product and adds exact chosen items", async ({
  page,
}) => {
  await home(page);
  await page
    .getByRole("button", { name: "Shop the Emerald Edit", exact: false })
    .click();
  await expect(
    page.getByRole("button", { name: "Add Complete Look to Cart" }),
  ).toBeDisabled();
  for (const name of [
    "Emerald Tailored Blazer",
    "Ivory Camisole",
    "Structured Handbag",
  ]) {
    await page.getByRole("button", { name: `Configure ${name}` }).click();
    if (name !== "Structured Handbag")
      await page
        .locator("#look-options")
        .getByRole("button", { name: "M", exact: true })
        .click();
    await page.getByRole("button", { name: "Save outfit selection" }).click();
  }
  await page.getByRole("button", { name: "Add Complete Look to Cart" }).click();
  await expect(page.getByRole("heading", { name: "My bag (3)" })).toBeVisible();
  await expect(page.getByText("$105.00", { exact: true })).toBeVisible();
});
test("F G: retailer fulfillment, customer registration boundary and staff operations", async ({
  page,
}) => {
  test.setTimeout(120000);
  await home(page);
  await addBlazer(page);
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await page.getByRole("button", { name: "Continue to Checkout" }).click();
  await login(page);
  await page
    .getByRole("button", { name: "Harare Demo Collection Hub", exact: false })
    .click();
  await page.getByRole("button", { name: "Review shipping & items" }).click();
  await page.getByRole("button", { name: "Place demo order" }).click();
  const assignedOrderId = (
    await page.locator(".order-number").innerText()
  ).split(/\s/)[0];
  await page.goto("/");
  await access(page, "Boutique Operations");
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page
    .locator(`[data-studio-order="${assignedOrderId}"] .studio-order-main`)
    .click();
  await expect(
    page.getByText(
      "ShopSure handles customer communication, packaging, labeling and delivery.",
      { exact: false },
    ),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Confirm available", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Ready for collection", exact: true })
    .click();
  await expect(page.locator("body")).not.toContainText("demo@example.test");
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await page
    .getByRole("button", { name: "Edit Emerald Tailored Blazer", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Emerald Tailored Blazer Emerald M available quantity", {
      exact: true,
    })
    .fill("2");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "Save published changes", exact: true })
    .click();
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page
    .getByRole("button", { name: "Log in / Sign up", exact: false })
    .click();
  await page.getByRole("button", { name: "Sign Up", exact: true }).click();
  await expect(page.locator("select")).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Your name" })
    .fill("Demo New Shopper");
  await page
    .getByRole("textbox", { name: "Email or phone number" })
    .fill("new@example.test");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("demo-only");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(
    page.getByText("Demo New Shopper", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "admin portal" })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Corridor Courier", exact: false })
    .click();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Confirm physical pickup (demo)" }),
  ).toHaveCount(0);
  await expect(
    page.getByText("This legacy portal cannot transfer its custody", {
      exact: false,
    }),
  ).toBeVisible();
});
for (const [width, height] of [
  [360, 800],
  [375, 667],
  [390, 844],
  [412, 915],
])
  test(`H: mobile ${width}x${height}, images, safe scrolling and navigation`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await home(page);
    await page.getByRole("button", { name: "Show promotion 1" }).click();
    await page.screenshot({ path: `test-results/home-${width}.png` });
    await page
      .getByRole("button", { name: "Add Sage Satin Scarf to cart" })
      .scrollIntoViewIfNeeded();
    await expect(
      page.getByRole("button", { name: "Add Sage Satin Scarf to cart" }),
    ).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    expect(
      await page
        .locator("img")
        .evaluateAll((imgs) =>
          imgs
            .filter((i) => i.complete && i.naturalWidth === 0)
            .map((i) => i.src),
        ),
    ).toEqual([]);
    await page.getByRole("button", { name: "Me", exact: true }).click();
    await page.getByRole("button", { name: "Shop", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Add Sage Satin Scarf to cart" }),
    ).toBeInViewport();
    expect(errors).toEqual([]);
  });

test("product details, size guide, gallery, validation and browser back", async ({
  page,
}) => {
  await home(page);
  await page
    .getByRole("button", { name: "View Emerald Tailored Blazer", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Emerald Tailored Blazer", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Size Guide", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("body measurements");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Next image" }).click();
  await page.getByRole("button", { name: /Add to Cart/ }).click();
  await expect(
    page.getByRole("dialog", { name: "Choose your fit" }),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "M", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm variant" }).click();
  await page.getByRole("button", { name: "Open cart", exact: true }).click();
  await expect(page.getByText("Emerald · M", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Emerald Tailored Blazer", exact: true }),
  ).toBeVisible();
});

// Additional fulfillment and operations boundaries.
test("separate origins, color requirement and address validation", async ({
  page,
}) => {
  await home(page);
  await addBlazer(page);
  await page
    .getByRole("button", { name: "Add Oversized Hoodie to cart", exact: true })
    .click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "M", exact: true }).click();
  await sheet.getByRole("button", { name: "Confirm variant" }).click();
  await expect(sheet.getByRole("alert")).toContainText("color");
  await sheet.getByRole("button", { name: "Grey", exact: true }).click();
  await sheet.getByRole("button", { name: "Confirm variant" }).click();
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await page.getByRole("button", { name: "Continue to Checkout" }).click();
  await login(page);
  await page.getByLabel("Delivery town").selectOption("Gweru");
  await expect(
    page.getByText("Shipping · 2 group(s)", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("$11.92", { exact: true })).toBeVisible();
  await expect(page.getByText("$84.92", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Home delivery", exact: true })
    .click();
  await page.getByLabel("Service area").selectOption("gweru-central");
  await page.getByRole("button", { name: "Review shipping & items" }).click();
  await expect(page.getByRole("alert")).toContainText("full street address");
  await page
    .getByLabel("Full street address, suburb and directions")
    .fill("123 Fictional Lane, Demo Suburb");
  await page.getByLabel("Phone for ShopSure delivery").fill("0770000000");
  await page.getByRole("button", { name: "Review shipping & items" }).click();
  await page.getByRole("button", { name: "Place demo order" }).click();
  await expect(
    page.getByText("Home delivery to 123 Fictional Lane, Demo Suburb, Gweru", {
      exact: false,
    }),
  ).toBeVisible();
});
test("admin approvals, configuration and superadmin audit management", async ({
  page,
}) => {
  await home(page);
  await access(page, "Platform Operations");
  await page.getByRole("button", { name: "Retailers", exact: true }).click();
  await page
    .getByRole("button", { name: "Approve demo retailer", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Approve demo retailer", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Invitations", exact: true }).click();
  await page.getByLabel("Invitee demo label").fill("Demo Courier 2");
  await page.getByRole("button", { name: "Create local invitation" }).click();
  await expect(
    page.getByText("Demo Courier 2 · deliverer · pending (not sent)", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Centres", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Centre town", exact: true })
    .selectOption("Norton");
  await page
    .getByLabel("Centre name", { exact: true })
    .fill("Demo Norton East");
  await page
    .getByLabel("Collection address", { exact: true })
    .fill("Fictional Collection Street");
  await page
    .getByLabel("Road-route km from Harare", { exact: true })
    .fill("44");
  await page.getByRole("button", { name: "Save approved demo centre" }).click();
  await expect(
    page.getByRole("heading", { name: "Demo Norton East" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Exit", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Platform Oversight", exact: false })
    .click();
  await page.getByRole("button", { name: "Audit", exact: true }).click();
  await expect(
    page.getByText("Configured approved demo collection point", {
      exact: false,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Admins", exact: true }).click();
  await page.getByRole("button", { name: "Suspend demo admin" }).click();
  await expect(
    page.getByRole("button", { name: "Restore demo admin" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Pause demo ordering" }).click();
  await expect(
    page.getByRole("button", { name: "Resume demo ordering" }),
  ).toBeVisible();
});
