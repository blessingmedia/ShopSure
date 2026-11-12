import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
const output = "docs/verification/refinement";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
});
const context = await browser.newContext();
const page = await context.newPage(),
  errors = [],
  checks = [];
page.on("pageerror", (error) => errors.push(error.message));
const nav = () => page.getByRole("navigation", { name: "Studio navigation" });
const pause = async () => {
  await page
    .getByText("Selected SKU saved to your bag.", { exact: true })
    .waitFor({ state: "hidden" });
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
};
try {
  await page.goto("http://127.0.0.1:5173/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: /Partner & staff demo/ }).click();
  await page.getByRole("button", { name: /Boutique Operations/ }).click();
  await nav().waitFor();
  for (const [width, height] of [
    [360, 800],
    [375, 667],
    [390, 844],
    [412, 915],
    [1280, 960],
  ]) {
    await page.setViewportSize({ width, height });
    for (const tab of ["Overview", "Orders", "Insights", "Products"]) {
      await nav().getByRole("button", { name: tab, exact: true }).click();
      await page.locator(".studio-scroll").evaluate((n) => (n.scrollTop = 0));
      await pause();
      await page.screenshot({
        path: `${output}/${tab.toLowerCase()}-${width}.png`,
      });
      if (width <= 412 && ["Overview", "Orders"].includes(tab)) {
        await page
          .locator(".studio-scroll")
          .evaluate((n) => (n.scrollTop = n.scrollHeight));
        await pause();
        await page.screenshot({
          path: `${output}/${tab.toLowerCase()}-bottom-${width}.png`,
        });
        await page.locator(".studio-scroll").evaluate((n) => (n.scrollTop = 0));
      }
      if (width === 390) {
        const axe = await new AxeBuilder({ page })
          .include('[data-workspace="studio"]')
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        checks.push({
          tab,
          width,
          violations: axe.violations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((n) => n.target),
          })),
        });
      }
      checks.push(
        await page.evaluate(
          ({ tab, width }) => ({
            tab,
            width,
            overflow:
              document.documentElement.scrollWidth > innerWidth ||
              document.querySelector(".studio-scroll").scrollWidth >
                document.querySelector(".studio-scroll").clientWidth + 1,
            navClear:
              document.querySelector(".studio-scroll").getBoundingClientRect()
                .bottom <=
              document
                .querySelector(".studio-bottom-nav")
                .getBoundingClientRect().top +
                1,
          }),
          { tab, width },
        ),
      );
    }
    const trigger = page.getByRole("button", {
      name: "Actions for Structured Handbag",
      exact: true,
    });
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    await pause();
    await page.screenshot({ path: `${output}/handbag-menu-${width}.png` });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Retailer profile menu" }).click();
    await pause();
    await page.screenshot({ path: `${output}/profile-${width}.png` });
    await page.getByRole("button", { name: /Switch to Shopping/ }).click();
    // The same ordinary shopping flow seeds a sized line; checkout stays untouched.
    if (width === 360) {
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
    }
    await page.getByRole("button", { name: "Cart", exact: true }).click();
    await pause();
    await page.screenshot({ path: `${output}/cart-${width}.png` });
    if (width === 390) {
      const axe = await new AxeBuilder({ page })
        .include(".shopping-bag")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      checks.push({
        tab: "Cart",
        width,
        violations: axe.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      });
    }
    checks.push(
      await page.evaluate(
        ({ width }) => ({
          tab: "Cart",
          width,
          overflow:
            document.querySelector(".shopping-bag").scrollWidth >
            document.querySelector(".shopping-bag").clientWidth + 1,
          footerClear:
            document.querySelector(".workflow-body").getBoundingClientRect()
              .bottom <=
            document.querySelector(".workflow-footer").getBoundingClientRect()
              .top +
              1,
        }),
        { width },
      ),
    );
    await page.getByRole("button", { name: "Me", exact: true }).click();
    await page.getByRole("button", { name: "My Studio", exact: true }).click();
  }
  await writeFile(
    `${output}/checks.json`,
    JSON.stringify({ errors, checks }, null, 2),
  );
  console.log(
    JSON.stringify(
      {
        errors,
        failures: checks.filter(
          (c) =>
            c.overflow ||
            c.navClear === false ||
            c.footerClear === false ||
            c.violations?.length,
        ),
        screenshots: 43,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
