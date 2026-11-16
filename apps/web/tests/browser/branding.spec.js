import { test, expect } from "./fixtures/shared-demo.js";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const output = "docs/verification/branding";
const glossy = "/assets/Glossy ShopSure Cart Logo.png";
const icon = "/assets/ShopSure Green Cart Icon.png";
async function openWorkspace(page, role) {
  await page.goto("/?controlLogin=1");
  const pending = page.waitForEvent("popup");
  await page.getByRole("button", { name: new RegExp(role) }).click();
  const p = await pending;
  await expect(p.locator("h1")).toBeVisible();
  return p;
}
async function aligned(p, prefix) {
  const row = p.locator(`.${prefix}-sidebar .${prefix}-brand-row`);
  const logo = await row.locator("img").boundingBox();
  const trigger = await row.getByRole("button").boundingBox();
  expect(
    Math.abs(logo.y + logo.height / 2 - trigger.y - trigger.height / 2),
  ).toBeLessThan(2);
  expect(logo.x + logo.width).toBeLessThanOrEqual(trigger.x + 1);
  const bounds = await row.boundingBox();
  expect(trigger.x + trigger.width).toBeLessThanOrEqual(
    bounds.x + bounds.width + 1,
  );
  await expect(row.getByRole("button")).toBeVisible();
}
test("dashboard branding stays inline expanded/collapsed in both themes and mobile drawers", async ({
  page,
}) => {
  test.setTimeout(120000);
  await fs.mkdir(output, { recursive: true });
  for (const [role, prefix] of [
    ["Platform Operations", "op"],
    ["Platform Oversight", "ct"],
  ]) {
    const p = await openWorkspace(page, role);
    await p.setViewportSize({ width: 1280, height: 600 });
    for (const theme of ["light", "dark"]) {
      const switcher = p.getByRole("button", {
        name: `Switch to ${theme} mode`,
      });
      if (await switcher.count()) await switcher.click();
      const expand = p.getByRole("button", {
        name: "Expand navigation",
        exact: true,
      });
      if (await expand.count()) await expand.click();
      await aligned(p, prefix);
      if (theme === "dark")
        await expect(
          p.locator(`.${prefix}-sidebar img.ss-brand-logo`),
        ).toHaveAttribute("src", glossy);
      await p
        .locator(".ss-brand-logo")
        .evaluateAll((els) => Promise.all(els.map((e) => e.decode())));
      await p.screenshot({ path: `${output}/${prefix}-${theme}-expanded.png` });
      await p
        .getByRole("button", { name: "Collapse navigation", exact: true })
        .click();
      await aligned(p, prefix);
      await expect(
        p.locator(`.${prefix}-sidebar img.ss-brand-logo`),
      ).toHaveAttribute("src", icon);
      await p
        .locator(".ss-brand-logo")
        .evaluateAll((els) => Promise.all(els.map((e) => e.decode())));
      await p.screenshot({
        path: `${output}/${prefix}-${theme}-collapsed.png`,
      });
      const axe = await new AxeBuilder({ page: p })
        .include(`.${prefix}-sidebar`)
        .analyze();
      expect(axe.violations).toEqual([]);
    }
    await p.setViewportSize({ width: 1024, height: 480 });
    await aligned(p, prefix);
    const footer = await p.locator(`.${prefix}-sidebar-bottom`).boundingBox();
    expect(footer.y + footer.height).toBeLessThanOrEqual(481);
    await p.setViewportSize({ width: 390, height: 844 });
    await p
      .getByRole("button", { name: "Open navigation", exact: true })
      .click();
    const drawer = p.locator(`.${prefix}-drawer`);
    await expect(drawer.locator("img.ss-brand-logo")).toHaveAttribute(
      "src",
      glossy,
    );
    await expect(
      drawer.getByRole("button", {
        name: /Expand navigation|Collapse navigation/,
      }),
    ).toHaveCount(0);
    await p
      .locator(".ss-brand-logo")
      .evaluateAll((els) => Promise.all(els.map((e) => e.decode())));
    await p.screenshot({ path: `${output}/${prefix}-mobile-dark.png` });
    await p.close();
  }
});
test("customer branding follows the theme and supplied favicon manifest assets resolve", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Log in / Sign up", exact: false })
    .click();
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator(".ss-auth img.ss-brand-logo")).toHaveAttribute(
    "src",
    glossy,
  );
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Shop", exact: true }).click();
  await expect(page.locator("img.ss-brand-logo").first()).toHaveAttribute(
    "src",
    glossy,
  );
  await expect(page.locator("img.ss-brand-logo").first()).toHaveJSProperty(
    "naturalWidth",
    2172,
  );
  const links = await page
    .locator(
      'link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]',
    )
    .evaluateAll((els) => els.map((el) => el.getAttribute("href")));
  expect(links).toHaveLength(5);
  for (const path of links) expect((await request.get(path)).ok()).toBe(true);
  const manifest = await (
    await request.get("/assets/favicon/site.webmanifest")
  ).json();
  expect(manifest.name).toBe("ShopSure");
  for (const image of manifest.icons)
    expect((await request.get(image.src)).ok()).toBe(true);
  await page.screenshot({ path: `${output}/customer-dark.png` });
});

test("supplied dark logo loads in Studio, Courier and Collect headers", async ({
  page,
  context,
}) => {
  await context.addInitScript(() =>
    localStorage.setItem("shopsure-ui-theme", "dark"),
  );
  for (const [role, selector] of [
    ["Boutique Operations", ".studio-brand"],
    ["Tawanda Moyo", ".c-brand"],
    ["Collect Operator", ".cl-brand"],
  ]) {
    await page.goto("/?controlLogin=1");
    await page.getByRole("button", { name: new RegExp(role) }).click();
    const logo = page.locator(`${selector} img.ss-brand-logo`);
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute("src", glossy);
    await expect(logo).toHaveJSProperty("naturalWidth", 2172);
    await page.screenshot({ path: `${output}/${selector.slice(1)}-dark.png` });
  }
});
