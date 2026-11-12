import { test, expect } from "./fixtures/shared-demo.js";
test("supplied fashion photos open, require sizes and retain chosen SKUs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Shop", exact: true }).waitFor();
  for (const name of [
    "Ivory Relaxed Co-ord",
    "Ochre Weekend Set",
    "Slate Polo & Trouser Set",
    "Sky Blue Wrap Suit",
    "Royal Blue Check Blazer",
  ]) {
    await page
      .getByRole("button", { name: `View ${name}`, exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(page.locator("#product-detail-photo")).toHaveJSProperty(
      "complete",
      true,
    );
    await expect(page.locator("#product-detail-photo")).not.toHaveJSProperty(
      "naturalWidth",
      0,
    );
    await expect(page.locator(".guide")).toContainText("Demo:");
    await page.getByRole("button", { name: /Add to Cart/ }).click();
    await expect(
      page.getByRole("dialog", { name: "Choose your fit" }),
    ).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "M", exact: true })
      .click();
    await page.getByRole("button", { name: "Confirm variant" }).click();
    await page.getByRole("button", { name: "Go back", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Shop", exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await expect(page.getByRole("heading", { name: "My bag (5)" })).toBeVisible();
  await expect(
    page.getByText("Slate / White · M", { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/expanded-cart-360.png" });
});
test("accessories are discoverable with usable dimensions and belt sizes", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Shop", exact: true }).waitFor();
  await page.getByRole("button", { name: "Accessories", exact: true }).click();
  await page
    .getByRole("button", { name: "View Classic Buckle Belt", exact: true })
    .click();
  await page.getByRole("button", { name: "Size Guide", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("buckle-to-middle-hole");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "90 cm", exact: true }).click();
  await page.getByRole("button", { name: /Add to Cart/ }).click();
  await page.getByRole("button", { name: "Open cart", exact: true }).click();
  await expect(
    page.getByText("Black / Gold · 90 cm", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Shop", exact: true }).click();
  await page
    .getByRole("button", { name: "View Classic Frame Sunglasses", exact: true })
    .click();
  await expect(page.locator(".guide")).toContainText("Frame width 145 mm");
  await expect(
    page.getByRole("button", { name: "One Size", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await page.getByRole("button", { name: "Jewelry", exact: true }).click();
  await page
    .getByRole("button", {
      name: "View Everyday Pendant Necklace",
      exact: true,
    })
    .click();
  await expect(page.locator(".guide")).toContainText(
    "Chain 45 cm plus 5 cm extender",
  );
});
