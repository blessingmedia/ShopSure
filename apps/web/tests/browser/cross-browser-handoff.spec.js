import { test, expect, chromium } from "./fixtures/shared-demo.js";

test("independent browser profiles use the same retailer code and see both confirmations", async ({
  page,
  demoWorkspace,
}, testInfo) => {
  test.setTimeout(180000);
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: true })
    .click();
  await page.getByRole("button", { name: /Tawanda Moyo/ }).click();
  await page.getByRole("button", { name: "Load shared courier demo" }).click();
  const edge = await chromium.launch({ channel: "msedge", headless: true });
  const other = await edge.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: { width: 390, height: 844 },
  });
  await other.addInitScript(
    (workspace) => localStorage.setItem("shopsure-shared-workspace", workspace),
    demoWorkspace,
  );
  try {
    const retailer = await other.newPage();
    await retailer.goto("/");
    await retailer.getByRole("button", { name: "Me", exact: true }).click();
    await retailer
      .getByRole("button", { name: "Partner & staff demo", exact: true })
      .click();
    await retailer.getByRole("button", { name: /Boutique Operations/ }).click();
    await retailer
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: "Orders", exact: true })
      .click();
    await retailer.getByRole("button", { name: /Collection PB-0001/ }).click();
    const code = (
      await retailer
        .locator("p")
        .filter({ hasText: /^Short pickup code:/ })
        .innerText()
    )
      .replace("Short pickup code:", "")
      .trim();
    await page
      .getByRole("button", { name: "View assignment", exact: true })
      .click();
    await page.getByRole("button", { name: /begin verification/ }).click();
    await page
      .getByRole("button", { name: "Enter code manually", exact: true })
      .click();
    await page.getByLabel("Retailer pickup code", { exact: true }).fill(code);
    await page
      .getByRole("button", { name: "Verify pickup code", exact: true })
      .click();
    await page
      .getByRole("checkbox", { name: "I checked the retailer" })
      .check();
    await page.getByRole("button", { name: /Save goods check/ }).click();
    await page.getByRole("button", { name: /Confirm received goods/ }).click();
    await expect(
      retailer.getByRole("button", { name: "Confirm handover", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Cancel handoff", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Cancel and retry", exact: true })
      .click();
    await expect(
      retailer.getByRole("img", { name: "Pickup QR for PB-0001", exact: true }),
    ).toBeVisible();
    const renewed = (
      await retailer
        .locator("p")
        .filter({ hasText: /^Short pickup code:/ })
        .innerText()
    )
      .replace("Short pickup code:", "")
      .trim();
    expect(renewed).not.toBe(code);
    await page
      .getByRole("button", { name: "Enter code manually", exact: true })
      .click();
    await page
      .getByLabel("Retailer pickup code", { exact: true })
      .fill(renewed);
    await page
      .getByRole("button", { name: "Verify pickup code", exact: true })
      .click();
    await page
      .getByRole("checkbox", { name: "I checked the retailer" })
      .check();
    await page.getByRole("button", { name: /Save goods check/ }).click();
    await page.getByRole("button", { name: /Confirm received goods/ }).click();
    await expect(
      retailer.getByRole("button", { name: "Confirm handover", exact: true }),
    ).toBeVisible();
    await retailer
      .getByRole("button", { name: "Confirm handover", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Handover completed", exact: true }),
    ).toBeVisible();
    await expect(
      retailer.getByRole("heading", {
        name: "Digital handover receipt",
        exact: true,
      }),
    ).toBeVisible();
    await page.reload();
    await retailer.reload();
    await expect(
      page.getByRole("navigation", { name: "Courier navigation" }),
    ).toBeVisible();
    await expect(
      retailer.getByRole("navigation", { name: "Studio navigation" }),
    ).toBeVisible();
    await page.screenshot({
      path: "docs/verification/cross-browser-courier.png",
    });
    await retailer.screenshot({
      path: "docs/verification/cross-browser-retailer.png",
    });
  } finally {
    await other.close();
    await edge.close();
  }
});
