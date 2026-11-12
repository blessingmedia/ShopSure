import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFile, mkdir } from "node:fs/promises";
const output =
  process.env.SHOPSURE_VERIFICATION_OUTPUT || "docs/verification/studio";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
});
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage(),
    errors = [],
    checks = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4175/?demoTools=1");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: false })
    .click();
  await expect(
    page.getByRole("button", {
      name: "SmartHandoff development test harness",
      exact: true,
    }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Boutique Operations", exact: false })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
  for (const tab of ["Overview", "Products", "Orders", "Insights", "Store"]) {
    await page
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: tab, exact: true })
      .click();
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    checks.push({
      tab,
      violations: result.violations.map((v) => ({
        id: v.id,
        targets: v.nodes.map((n) => n.target),
      })),
    });
    expect(result.violations, tab).toEqual([]);
  }
  await page
    .getByRole("button", { name: "ShopSure review status", exact: false })
    .click();
  await expect(
    page.getByText("Development catalog fixture", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await page
    .getByRole("button", { name: "Switch to Shopping", exact: false })
    .click();
  await expect(
    page.getByRole("button", { name: "Search products", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: "My Studio", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Store", exact: true }),
  ).toBeVisible();
  await mkdir(output, { recursive: true });
  await page.screenshot({
    path: `${output}/store-production-390.png`,
  });
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Products", exact: true })
    .click();
  const other = await context.newPage();
  other.on("pageerror", (e) => errors.push(e.message));
  await other.goto("http://127.0.0.1:4175/");
  await other
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Products", exact: true })
    .click();
  const card = other.locator('[data-studio-product="tailored-blazer"]');
  const total = Number((await card.innerText()).match(/Available: (\d+)/)[1]);
  await page
    .locator('[data-studio-product="tailored-blazer"]')
    .getByRole("button", { name: "Edit stock", exact: true })
    .click();
  const quantity = page.getByLabel(
    "Emerald Tailored Blazer Emerald M available quantity",
    { exact: true },
  );
  const before = Number(await quantity.inputValue());
  await quantity.fill("10");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "Save published changes", exact: true })
    .click();
  await expect(card).toContainText(`Available: ${total + 10 - before}`);
  await other.close();
  await writeFile(
    `${output}/production-checks.json`,
    JSON.stringify(
      {
        url: "http://127.0.0.1:4175/",
        viewport: "390x844",
        checks,
        developmentControlsVisible: false,
        workspaceSwitchPassed: true,
        smartHandoffHarnessAbsent: true,
        crossTabInventoryUpdateWithoutReload: true,
        errors,
      },
      null,
      2,
    ),
  );
  expect(errors).toEqual([]);
  console.log(
    "Production: five tabs accessible, workspace switching passed, SmartHandoff harness absent, cross-tab inventory updated without reload, no uncaught errors.",
  );
} finally {
  await browser.close();
}
