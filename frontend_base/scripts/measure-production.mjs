import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    window.shopSureMeasurements = { lcpMs: null, cls: 0 };
    new PerformanceObserver(list => {
      window.shopSureMeasurements.lcpMs = list.getEntries().at(-1).startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.shopSureMeasurements.cls += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  const start = Date.now();
  await page.goto("http://127.0.0.1:4173/");
  await page.getByRole("button", { name: "Shop", exact: true }).waitFor();
  const homeReadyMs = Date.now() - start;
  await page.getByRole("button", { name: "Category", exact: true }).click();
  for (const name of ["Women", "Jewelry", "Shoes"]) await page.getByRole("button", { name: `Shop ${name}`, exact: true }).scrollIntoViewIfNeeded();
  await page.locator(".category-tile img").evaluateAll(images => Promise.all(images.map(i => i.decode())));
  await page.locator(".category-tile").first().scrollIntoViewIfNeeded();
  const metrics = await page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    return {
      ...window.shopSureMeasurements,
      domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
      loadMs: Math.round(navigation.loadEventEnd),
      resourceRequests: resources.length,
      transferBytes: resources.reduce((sum, r) => sum + r.transferSize, 0),
      images: resources.filter(r => r.initiatorType === "img").map(r => ({ file: r.name.split("/").pop(), bytes: r.transferSize, durationMs: Math.round(r.duration) })),
      brokenImages: [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.src),
    };
  });
  await mkdir("docs/verification", { recursive: true });
  await page.screenshot({ path: "docs/verification/categories-production-390.png" });
  const report = { environment: "Local production preview, desktop Chrome, 390x844 viewport, no network/CPU throttling, fresh browser context. Not a field-performance claim.", homeReadyMs, ...metrics, errors };
  await writeFile("docs/verification/production-metrics.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (errors.length || metrics.brokenImages.length) process.exitCode = 1;
} finally {
  await browser.close();
}
