import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
});
const output = "docs/verification/studio";
await mkdir(output, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5173/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Boutique Operations", exact: false })
    .click();
  await page
    .getByRole("heading", { name: /Good (morning|afternoon|evening)/ })
    .waitFor();
  const measurements = [];
  for (const [width, height] of [
    [360, 800],
    [375, 667],
    [390, 844],
    [412, 915],
    [1280, 960],
  ]) {
    await page.setViewportSize({ width, height });
    for (const tab of ["Overview", "Products", "Orders", "Insights", "Store"]) {
      await page
        .getByRole("navigation", { name: "Studio navigation" })
        .getByRole("button", { name: tab, exact: true })
        .click();
      await page
        .locator(".studio-scroll")
        .evaluate((node) => (node.scrollTop = 0));
      await page
        .locator(".studio-header img")
        .first()
        .evaluate((image) => image.decode());
      await page.screenshot({
        path: `${output}/${tab.toLowerCase()}-${width}.png`,
      });
      if (width <= 412) {
        await page
          .locator(".studio-scroll")
          .evaluate((node) => (node.scrollTop = node.scrollHeight));
        await page.screenshot({
          path: `${output}/${tab.toLowerCase()}-bottom-${width}.png`,
        });
      }
      measurements.push({
        width,
        tab,
        ...(await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth > innerWidth,
          workspace: !!document.querySelector('[data-workspace="studio"]'),
          broken: [...document.images]
            .filter((i) => i.complete && !i.naturalWidth)
            .map((i) => i.src),
          internalOverflow:
            document.querySelector(".studio-scroll").scrollWidth >
            document.querySelector(".studio-scroll").clientWidth + 1,
          navigationClearance:
            document.querySelector(".studio-scroll").getBoundingClientRect()
              .bottom <=
            document.querySelector(".studio-bottom-nav").getBoundingClientRect()
              .top +
              1,
        }))),
      });
    }
    if (width === 390) {
      await page.getByRole("button", { name: "Retailer profile menu" }).click();
      await page.screenshot({ path: `${output}/profile-390.png` });
      await page
        .getByRole("button", { name: "Switch to Shopping", exact: false })
        .click();
      await page
        .getByRole("button", { name: "Search products", exact: true })
        .waitFor();
      await page.screenshot({ path: `${output}/shopping-390.png` });
      await page.getByRole("button", { name: "Me", exact: true }).click();
      await page
        .getByRole("button", { name: "My Studio", exact: true })
        .click();
    }
  }
  await writeFile(
    `${output}/render-checks.json`,
    JSON.stringify({ errors, measurements }, null, 2),
  );
  console.log(
    JSON.stringify(
      {
        errors,
        captures: measurements.length,
        overflow: measurements.filter((m) => m.overflow),
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
