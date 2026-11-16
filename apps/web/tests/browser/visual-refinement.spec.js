import { test, expect } from "./fixtures/shared-demo.js";
test.setTimeout(120000);
async function enter(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: /Partner & staff demo/ }).click();
  await page.getByRole("button", { name: /Boutique Operations/ }).click();
  await expect(page.locator('[data-workspace="studio"]')).toBeVisible();
}
for (const width of [375, 1280]) {
  test(`product menu stays beside its trigger inside the app at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    await enter(page);
    await page
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: "Products", exact: true })
      .click();
    const trigger = page.getByRole("button", {
      name: "Actions for Structured Handbag",
      exact: true,
    });
    await trigger.scrollIntoViewIfNeeded();
    const before = await trigger.boundingBox();
    await trigger.click();
    const dialog = page.getByRole("dialog", {
      name: "Structured Handbag",
      exact: true,
    });
    await expect(dialog).toBeVisible();
    await expect
      .poll(async () => {
        const r = await dialog.boundingBox(),
          frame = await page.locator('[data-workspace="studio"]').boundingBox();
        return (
          r.x >= frame.x &&
          r.x + r.width <= frame.x + frame.width &&
          r.y >= frame.y &&
          r.y + r.height <= frame.y + frame.height &&
          Math.min(
            Math.abs(r.y - before.y - before.height),
            Math.abs(r.y + r.height - before.y),
          ) < 20
        );
      })
      .toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });
}
test("Overview metrics navigate to the correct live filters and all order filters are reachable", async ({
  page,
}) => {
  await enter(page);
  await page
    .getByRole("button", { name: /Availability confirmations/ })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Awaiting confirmation (2)",
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-studio-order]")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Scroll order status filters" })
    .click();
  await page
    .getByRole("button", { name: "Completed (2)", exact: true })
    .click();
  await expect(page.locator("[data-studio-order]")).toHaveCount(2);
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Overview", exact: true })
    .click();
  await page.getByRole("button", { name: /Low-stock variants/ }).click();
  await expect(
    page.getByRole("button", { name: "Low stock", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-studio-product]")).toHaveCount(1);
});
test("Cart stepper, variant editing, removal, subtotal and checkout gate remain connected", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", {
      name: "Add Emerald Tailored Blazer to cart",
      exact: true,
    })
    .click();
  await page
    .getByRole("dialog", { name: "Choose your fit" })
    .getByRole("button", { name: "M", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm variant" }).click();
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Decrease Emerald Tailored Blazer quantity",
    }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Increase Emerald Tailored Blazer quantity" })
    .click();
  await expect(page.locator(".shopping-bag .total")).toContainText("$90.00");
  await page
    .getByRole("button", { name: "Edit size / color", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Edit your selection" })
    .getByRole("button", { name: "S", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm variant" }).click();
  await expect(page.locator(".bag-item")).toHaveCount(1);
  await expect(page.locator(".bag-item-copy")).toContainText("Emerald · S");
  await page.getByRole("button", { name: /Continue to Checkout/ }).click();
  await expect(
    page.getByText("Sign in or create a customer demo account", {
      exact: false,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Remove Emerald Tailored Blazer",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your bag is waiting." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Continue to Checkout/ }),
  ).toHaveCount(0);
});
