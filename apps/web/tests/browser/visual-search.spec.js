import { test, expect } from "./fixtures/shared-demo.js";
import path from "node:path";
async function open(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Shop", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Try visual search", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Visual search" }),
  ).toBeVisible();
}
test("actual gallery files rank differently, blank image has no match, camera has file fallback", async ({
  page,
}) => {
  await open(page);
  const requests = [];
  page.on("request", (r) => {
    if (r.method() === "POST") requests.push(r.url());
  });
  const chooser = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Choose image from gallery", exact: true })
    .click();
  await (
    await chooser
  ).setFiles(path.resolve("public/assets/clean-blazer.webp"));
  await expect(
    page.locator("[data-visual-results] [data-product-id]").first(),
  ).toHaveAttribute("data-product-id", "tailored-blazer", { timeout: 30000 });
  await expect(
    page.getByRole("img", { name: "Your selected search image" }),
  ).toBeVisible();
  await page
    .getByLabel("Choose image from gallery", { exact: true })
    .setInputFiles(path.resolve("public/assets/supplied-sky-suit.webp"));
  await expect(
    page.locator("[data-visual-results] [data-product-id]").first(),
  ).toHaveAttribute("data-product-id", "sky-blue-wrap-suit");
  await page
    .getByLabel("Choose image from gallery", { exact: true })
    .setInputFiles(path.resolve("tests/fixtures/blank.png"));
  await expect(
    page.getByRole("heading", { name: "No visual match", exact: true }),
  ).toBeVisible();
  await expect(page.locator("[data-visual-results]")).toHaveCount(0);
  await page
    .getByLabel("Choose image from gallery", { exact: true })
    .setInputFiles({
      name: "bad.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not an image"),
    });
  await expect(page.getByRole("alert")).toContainText("JPEG");
  await page
    .getByLabel("Take photo", { exact: true })
    .setInputFiles(path.resolve("public/assets/accessory-belt.webp"));
  await expect(
    page.locator("[data-visual-results] [data-product-id]").first(),
  ).toHaveAttribute("data-product-id", "buckle-belt");
  expect(requests).toEqual([]);
  await page.getByRole("button", { name: "Clear selected image" }).click();
  await expect(
    page.getByRole("img", { name: "Your selected search image" }),
  ).toHaveCount(0);
});
test("outfit hotspots use visible garment coordinates and choices survive details", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Shop", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Shop the Emerald Edit", exact: false })
    .click();
  await expect(
    page.getByRole("button", { name: "Add Complete Look to Cart" }),
  ).toBeDisabled();
  const bag = page.locator('[data-look-hotspot="classic-handbag"]');
  expect(await bag.evaluate((e) => parseFloat(e.style.left))).toBeLessThan(40);
  await page
    .getByRole("button", { name: "Configure Emerald Tailored Blazer" })
    .click();
  await page
    .locator("#look-options")
    .getByRole("button", { name: "M", exact: true })
    .click();
  await page.getByRole("button", { name: "Save outfit selection" }).click();
  await page
    .locator('[data-look-item="tailored-blazer"]')
    .getByRole("button", { name: "Full product details" })
    .click();
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Emerald / M · Change", exact: true }),
  ).toBeVisible();
});
