import { chromium, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const output = "docs/verification/refinement";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
});
const context = await browser.newContext({
  viewport: { width: 375, height: 667 },
  reducedMotion: "reduce",
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (error) => errors.push(error.message));
async function add(name, size) {
  await page
    .getByRole("button", { name: `Add ${name} to cart`, exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Choose your fit" })
    .getByRole("button", { name: size, exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm variant" }).click();
  const toast = page
    .getByRole("status")
    .filter({ hasText: "Selected SKU saved to your bag." });
  await toast.waitFor({ state: "visible" });
  await toast.waitFor({ state: "detached" });
}
try {
  await page.goto("http://127.0.0.1:5173/");
  await add("Emerald Tailored Blazer", "M");
  await add("Ivory Relaxed Co-ord", "M");
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await expect(page.locator(".bag-item")).toHaveCount(2);
  await expect(page.locator(".shopping-bag .total")).toContainText("$113.00");
  await page
    .getByText("Selected SKU saved to your bag.", { exact: true })
    .waitFor({ state: "hidden" });
  for (const [width, height] of [
    [375, 667],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `${output}/cart-two-items-${width}.png` });
    await page
      .locator(".shopping-bag .workflow-body")
      .evaluate((n) => (n.scrollTop = n.scrollHeight));
    const last = page.locator(".bag-item").last();
    const bottom =
      (await last.boundingBox()).y + (await last.boundingBox()).height;
    expect(bottom).toBeLessThanOrEqual(
      (await page.locator(".workflow-footer").boundingBox()).y,
    );
    await page.screenshot({
      path: `${output}/cart-two-items-bottom-${width}.png`,
    });
  }
  const plus = page.getByRole("button", {
    name: "Increase Emerald Tailored Blazer quantity",
  });
  for (let i = 0; i < 6; i++) await plus.click();
  await expect(plus).toBeDisabled();
  await expect(page.locator(".shopping-bag .total")).toContainText("$383.00");
  await page
    .getByRole("button", {
      name: "Remove Emerald Tailored Blazer",
      exact: true,
    })
    .click();
  await expect(page.locator(".bag-item")).toHaveCount(1);
  await expect(page.locator(".shopping-bag .total")).toContainText("$68.00");
  await page.reload();
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await expect(page.locator(".shopping-bag .total")).toContainText("$68.00");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: /Partner & staff demo/ }).click();
  await page.getByRole("button", { name: /Boutique Operations/ }).click();
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Products", exact: true })
    .click();
  const trigger = page.getByRole("button", {
    name: "Actions for Structured Handbag",
    exact: true,
  });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  await page.setViewportSize({ width: 1280, height: 960 });
  const dialog = page.getByRole("dialog", {
    name: "Structured Handbag",
    exact: true,
  });
  await expect
    .poll(async () => {
      const r = await dialog.boundingBox(),
        f = await page.locator('[data-workspace="studio"]').boundingBox();
      return (
        r.x >= f.x &&
        r.x + r.width <= f.x + f.width &&
        r.y >= f.y &&
        r.y + r.height <= f.y + f.height
      );
    })
    .toBe(true);
  await page.screenshot({
    path: `${output}/menu-after-resize-reduced-motion.png`,
  });
  await page.mouse.click(10, 10);
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(errors).toEqual([]);
  await writeFile(
    `${output}/interaction-checks.json`,
    JSON.stringify(
      {
        twoItemSubtotal: true,
        stockMaximum: true,
        removalSubtotal: true,
        cartPersistence: true,
        finalItemClear: true,
        menuResizesWithinFrame: true,
        outsideDismiss: true,
        focusRestored: true,
        reducedMotion: true,
        errors,
      },
      null,
      2,
    ),
  );
  console.log(
    "Two-item cart, stock maximum, subtotal, persistence, final-item clearance, menu resize, outside dismissal and focus passed with reduced motion.",
  );
} catch (error) {
  await page.screenshot({ path: `${output}/interaction-failure.png` });
  console.error(
    JSON.stringify(
      { errors, body: await page.locator("body").innerText() },
      null,
      2,
    ),
  );
  throw error;
} finally {
  await browser.close();
}
