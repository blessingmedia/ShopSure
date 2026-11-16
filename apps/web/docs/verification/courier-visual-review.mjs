import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.addInitScript(() => localStorage.setItem("shopsure-shared-workspace", "test-visual-review"));
await page.goto("http://127.0.0.1:5173");
await page.getByRole("button", { name: "Me", exact: true }).click();
await page
  .getByRole("button", { name: "Partner & staff demo", exact: true })
  .click();
await page.getByRole("button", { name: /Tawanda Moyo/ }).click();
async function shot(name, bottom = false) {
  await page
    .locator(".c-scroll")
    .evaluate((el, b) => (el.scrollTop = b ? el.scrollHeight : 0), bottom);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/verification/polished-${name}.png` });
  expect(
    await page
      .locator(".c-scroll")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
}
async function tab(name) {
  await page
    .getByRole("navigation", { name: "Courier navigation" })
    .getByRole("button", { name, exact: true })
    .click();
}
await shot("welcome");
await page.getByRole("button", { name: "Load shared courier demo" }).click();
await shot("tasks");
const cdp = await page.context().newCDPSession(page);
await cdp.send("DOM.enable");
await cdp.send("CSS.enable");
const { root } = await cdp.send("DOM.getDocument");
const { nodeId } = await cdp.send("DOM.querySelector", {
  nodeId: root.nodeId,
  selector: ".c-page-heading h1",
});
console.log(
  JSON.stringify(await cdp.send("CSS.getPlatformFontsForNode", { nodeId })),
);
for (const name of ["Route", "History", "Profile"]) {
  await tab(name);
  await shot(name.toLowerCase());
}
await shot("profile-bottom", true);
await page
  .getByRole("button", { name: "Scanner settings", exact: false })
  .click();
await page.screenshot({ path: "docs/verification/polished-settings.png" });
await page.getByRole("button", { name: "Close dialog", exact: true }).click();
await tab("Tasks");
await page
  .getByRole("button", { name: "View assignment", exact: true })
  .click();
await shot("assignment");
await shot("assignment-bottom", true);
await page.getByRole("button", { name: /begin verification/ }).click();
await shot("scanner");
await shot("scanner-bottom", true);
await page
  .getByRole("button", { name: "Enter code manually", exact: true })
  .click();
await shot("manual-code", true);
await page.getByText("Demo scan tools", { exact: true }).click();
await page
  .getByRole("button", { name: "Use generated demo code", exact: true })
  .click();
await shot("inspection");
await shot("inspection-bottom", true);
await page.getByRole("checkbox", { name: "I checked the retailer" }).check();
await page.getByRole("button", { name: /Save goods check/ }).click();
await shot("confirm", true);
await page.getByRole("button", { name: /Confirm received goods/ }).click();
await shot("awaiting", true);
await tab("Profile");
await page.getByRole("button", { name: "Sign out", exact: true }).click();
await page
  .getByRole("button", { name: "Sign out and keep saved work" })
  .click();
await page.getByRole("button", { name: /Boutique Operations/ }).click();
await page
  .getByRole("navigation", { name: "Studio navigation" })
  .getByRole("button", { name: "Orders", exact: true })
  .click();
await page.getByRole("button", { name: /Collection PB-/ }).click();
await page
  .getByRole("button", { name: "Confirm handover", exact: true })
  .click();
await expect(
  page.getByRole("heading", { name: "Digital handover receipt" }),
).toBeVisible();
await page.getByRole("button", { name: "Retailer profile menu" }).click();
await page
  .getByRole("button", { name: "Switch to Shopping", exact: false })
  .click();
await page.getByRole("button", { name: "Me", exact: true }).click();
await page
  .getByRole("button", { name: "Partner & staff demo", exact: true })
  .click();
await page.getByRole("button", { name: /Tawanda Moyo/ }).click();
await tab("Tasks");
await page.waitForTimeout(3200);
await shot("completed");
await page.getByRole("button", { name: /SS-1028 Harare Dispatch/ }).click();
await page
  .getByRole("button", { name: "View custody receipt", exact: true })
  .click();
await shot("receipt");
await shot("receipt-bottom", true);
await tab("History");
await shot("history-populated");
await tab("Tasks");
for (const [width, height] of [
  [360, 800],
  [375, 667],
  [412, 915],
  [1440, 1000],
]) {
  await page.setViewportSize({ width, height });
  await shot(`completed-${width}`);
}
await browser.close();
