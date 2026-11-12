import { test, expect } from "./fixtures/shared-demo.js";
import AxeBuilder from "@axe-core/playwright";

test("customer entry screens meet automated WCAG checks", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Shop", exact: true }).waitFor();
  for (const name of ["Shop", "Category", "Cart", "Me"]) {
    await page.getByRole("button", { name, exact: true }).click();
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    await testInfo.attach(`${name}-accessibility.json`, { body: JSON.stringify(result.violations, null, 2), contentType: "application/json" });
    expect.soft(result.violations, `${name} accessibility`).toEqual([]);
  }
});
