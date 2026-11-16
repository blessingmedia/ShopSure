import { test, expect } from "./fixtures/shared-demo.js";
import fs from "node:fs/promises";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
const dir = "docs/verification/collect-premium/after";
async function login(page) {
  await page.goto("/");
  await fs.mkdir(dir, { recursive: true });
  await expect(
    page.getByRole("button", { name: "Me", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `${dir}/customer-home-context.png`,
    scale: "css",
  });
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: true })
    .click();
  await page.getByRole("button", { name: /Collect Operator/ }).click();
  await expect(
    page.getByRole("heading", { name: "ShopSure Collect", exact: true }),
  ).toBeVisible();
}
async function tab(page, name) {
  for (
    let depth = 0;
    depth < 4 &&
    !(await page
      .getByRole("navigation", { name: "Collect navigation" })
      .count());
    depth++
  ) {
    await page.getByRole("button", { name: "Back", exact: true }).click();
  }
  await page
    .getByRole("navigation", { name: "Collect navigation" })
    .getByRole("button", { name, exact: true })
    .click();
}
test("wrong receiving code gives actionable feedback in the current scrolled viewport", async ({
  page,
}) => {
  await login(page);
  await fs.mkdir(dir, { recursive: true });
  if (process.env.COLLECT_AUDIT === "1")
    await page.screenshot({ path: `${dir}/before-home.png` });
  await page.getByRole("button", { name: "Open scanner", exact: true }).click();
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  await page
    .getByLabel("Customer collection code", { exact: true })
    .fill("INCOMING-1043-A");
  await page.getByRole("button", { name: "Verify code", exact: true }).click();
  if (process.env.COLLECT_AUDIT === "1") {
    await page.screenshot({ path: `${dir}/before-hidden-error.png` });
    await fs.writeFile(
      `${dir}/before-metrics.json`,
      JSON.stringify(
        await page.evaluate(() => {
          const error = document.querySelector("[role=alert]"),
            scroll = document.querySelector(".cl-scroll");
          return {
            error: error?.getBoundingClientRect().toJSON(),
            scroll: scroll.getBoundingClientRect().toJSON(),
            scrollTop: scroll.scrollTop,
            bodySize: getComputedStyle(scroll).fontSize,
            devicePixelRatio,
            hasTouch: navigator.maxTouchPoints,
          };
        }),
        null,
        2,
      ),
    );
  }
  const alert = page.getByRole("alert").filter({ hasText: "Wrong code type" });
  await expect(alert).toBeVisible();
  const rect = await alert.boundingBox();
  expect(rect.y).toBeGreaterThanOrEqual(0);
  expect(rect.y + rect.height).toBeLessThan(844);
  await expect(alert).toContainText("Ask the customer");
  await page.screenshot({ path: `${dir}/after-wrong-code.png`, scale: "css" });
});

async function snapshot(page) {
  return page.evaluate(async () => {
    const { readStudioSnapshot } = await import("/src/studio/persistence.js");
    return readStudioSnapshot();
  });
}
async function capture(page, name) {
  const scroll = page.locator(".cl-scroll");
  const top = await scroll.evaluate((e) => e.scrollTop);
  for (const [width, height] of [
    [360, 800],
    [375, 667],
    [390, 844],
    [412, 915],
  ]) {
    await page.setViewportSize({ width, height });
    await scroll.evaluate((e) => {
      e.scrollTop = 0;
    });
    expect(await scroll.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `${dir}/${name}-${width}.png`,
      scale: "css",
    });
    if (width === 390) {
      const accessibility = await new AxeBuilder({ page })
        .include(".collect-workspace")
        .analyze();
      expect(accessibility.violations).toEqual([]);
      const geometry = await page.evaluate(() => {
        const scroll = document.querySelector(".cl-scroll"),
          actions = document.querySelector(".cl-task-action-host"),
          content = document.querySelector(".cl-content");
        return {
          viewport: {
            width: innerWidth,
            height: innerHeight,
            dpr: devicePixelRatio,
            touch: navigator.maxTouchPoints,
          },
          scroll: {
            height: scroll.clientHeight,
            contentHeight: scroll.scrollHeight,
          },
          wordCount: content.innerText.trim().split(/\s+/).length,
          actionBounds: actions?.getBoundingClientRect().toJSON(),
          navigationVisible: !!document.querySelector(".cl-bottom-nav"),
        };
      });
      await fs.writeFile(
        `${dir}/${name}-metrics.json`,
        JSON.stringify(geometry, null, 2),
      );

      await scroll.evaluate((e) => {
        e.scrollTop = e.scrollHeight;
      });
      await page.screenshot({
        path: `${dir}/${name}-scrolled.png`,
        scale: "css",
      });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await scroll.evaluate((e, y) => {
    e.scrollTop = y;
  }, top);
}
test("touch journeys cover receiving, interruptions, storage, release, duplicate collection and every reference screen", async ({
  page,
  context,
}) => {
  test.setTimeout(240000);
  const errors = [],
    network = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("requestfailed", (r) =>
    network.push({ url: r.url(), error: r.failure()?.errorText }),
  );
  await login(page);
  expect(
    await page.evaluate(() => ({
      dpr: devicePixelRatio,
      touch: navigator.maxTouchPoints,
    })),
  ).toEqual({ dpr: 3, touch: 1 });
  await capture(page, "00-home");
  await tab(page, "Parcels");
  await capture(page, "02-parcels");
  await page
    .getByRole("button", { name: "Receive incoming parcel", exact: true })
    .click();
  await capture(page, "04-receive");
  await page.getByLabel("Or enter parcel ID").fill("PKG-1043-A");
  await page
    .getByRole("button", { name: "Continue to inspection", exact: true })
    .click();
  for (const name of [
    "Correct parcel identifier",
    "Seal intact and reference matches",
    "No visible damage or discrepancies",
    "Authorized courier handoff verified",
  ])
    await page.getByLabel(name, { exact: true }).check();
  await page
    .getByLabel("Receiving notes (optional)")
    .fill("Seal matched. No visible damage.");
  await page.getByLabel("Package count", { exact: true }).fill("2");
  await expect(
    page.getByText(
      "Expected 1 package. Check any difference with the courier before continuing.",
    ),
  ).toBeVisible();
  await page.getByLabel("Package count", { exact: true }).fill("1");
  await page
    .getByRole("button", { name: "Continue to storage", exact: true })
    .click();
  await page.getByText("Other storage locations", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: /^B-04 Occupied /, exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", {
      name: /^C-03 Different package size /,
      exact: true,
    }),
  ).toBeDisabled();
  await page.getByText("Other storage locations", { exact: true }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByLabel("Receiving notes (optional)")).toHaveValue(
    "Seal matched. No visible damage.",
  );
  await page
    .getByRole("button", { name: "Continue to storage", exact: true })
    .click();
  await page
    .getByRole("button", { name: /^A-01 Available /, exact: true })
    .click();
  await page
    .getByLabel("Parcel physically placed on Shelf A-01", { exact: true })
    .check();
  await capture(page, "05-storage");
  const before = (await snapshot(page)).custodyReceipts.length;
  await context.setOffline(true);
  await page
    .getByRole("button", { name: "Confirm received & stored", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Reconnect");
  expect((await snapshot(page)).custodyReceipts.length).toBe(before);
  await context.setOffline(false);
  let delayed = false;
  await page.route("**/_shopsure/demo-state", async (route) => {
    if (route.request().method() === "PUT" && !delayed) {
      delayed = true;
      await new Promise((r) => setTimeout(r, 900));
    }
    await route.continue();
  });
  await page
    .getByRole("button", { name: "Confirm received & stored", exact: true })
    .click();
  const back = page.getByRole("button", { name: "Back", exact: true });
  await expect(back).toBeDisabled();
  const target = await back.boundingBox();
  await page.touchscreen.tap(
    target.x + target.width / 2,
    target.y + target.height / 2,
  );
  await expect(
    page.getByRole("heading", { name: "Parcel details", exact: true }),
  ).toBeVisible();
  await page.unroute("**/_shopsure/demo-state");
  await capture(page, "03-details");
  let s = await snapshot(page);
  expect(
    s.notifications.filter(
      (n) => n.parcelId === "PKG-1043-A" && n.type === "COLLECTION_READY",
    ),
  ).toHaveLength(1);
  expect(
    s.parcelStorageAssignments.filter(
      (a) => a.parcelId === "PKG-1043-A" && a.assignmentStatus === "ACTIVE",
    ),
  ).toHaveLength(1);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Parcel details", exact: true }),
  ).toBeVisible();
  expect((await snapshot(page)).custodyReceipts.length).toBe(before + 1);
  await page
    .getByRole("button", { name: "Scan customer collection code", exact: true })
    .click();
  await capture(page, "01-scanner");
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  await page
    .getByLabel("Customer collection code", { exact: true })
    .fill("COLLECT-1043-A");
  await page.getByRole("button", { name: "Verify code", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Release parcel", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Collect navigation" }),
  ).toHaveCount(0);
  for (const size of [
    { width: 360, height: 800 },
    { width: 375, height: 667 },
    { width: 390, height: 844 },
    { width: 412, height: 915 },
  ]) {
    await page.setViewportSize(size);
    const box = await page
      .getByRole("button", { name: "Confirm handover", exact: true })
      .boundingBox();
    expect(box.y).toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await capture(page, "00-verification");
  for (const name of [
    "Confirm parcel ID",
    "Confirm package condition",
    "Confirm collector authorization",
  ])
    await page.getByLabel(name, { exact: true }).check();
  await page.getByLabel("Collector PIN", { exact: true }).fill("000000");
  await page
    .getByRole("button", { name: "Confirm handover", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "Collector could not be verified",
  );
  await page.screenshot({ path: `${dir}/wrong-pin-dialog.png`, scale: "css" });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await page.getByLabel("Collector PIN", { exact: true }).fill("458731");
  await context.setOffline(true);
  await page
    .getByRole("button", { name: "Confirm handover", exact: true })
    .click();
  expect(
    (await snapshot(page)).parcels.find((p) => p.parcelId === "PKG-1043-A")
      .collectStatus,
  ).toBe("READY");
  await expect(page.getByRole("alert")).toContainText("Reconnect");
  await context.setOffline(false);
  await page
    .getByRole("button", { name: "Confirm handover", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Parcel released", exact: true }),
  ).toBeVisible();
  await capture(page, "08-released");
  s = await snapshot(page);
  expect(
    s.parcelStorageAssignments.find((a) => a.parcelId === "PKG-1043-A")
      .assignmentStatus,
  ).toBe("REMOVED");
  expect(
    s.storageLocations.find((l) => l.locationId === "kadoma:A-01")
      .occupiedCapacity,
  ).toBe(0);
  expect(
    s.custodyReceipts.filter(
      (r) => r.type === "RELEASED" && r.parcelId === "PKG-1043-A",
    ),
  ).toHaveLength(1);
  await page
    .getByRole("button", { name: "Scan next parcel", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  await page
    .getByLabel("Customer collection code", { exact: true })
    .fill("COLLECT-1043-A");
  await page.getByRole("button", { name: "Verify code", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Parcel already collected");
  await page.keyboard.press("Tab");
  expect(await dialog.evaluate((e) => e.contains(document.activeElement))).toBe(
    true,
  );
  await dialog
    .getByRole("button", { name: "View collection record", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Collection receipt", exact: true }),
  ).toBeVisible();
  await tab(page, "History");
  await capture(page, "06-history");
  await tab(page, "Profile");
  await capture(page, "07-profile");
  await page.getByText("Centre storage layout", { exact: true }).click();
  await expect(page.getByText("B-04", { exact: true })).toBeVisible();
  await tab(page, "Scan");
  await page
    .getByRole("button", { name: "Receive incoming parcel", exact: true })
    .click();
  await page.getByLabel("Or enter parcel ID").fill("PKG-1044-A");
  await page
    .getByRole("button", { name: "Continue to inspection", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Report mismatch", exact: true })
    .click();
  await page.getByLabel("Damaged parcel", { exact: true }).check();
  await page
    .getByLabel("Additional details (optional)")
    .fill("Box crushed. Keep secured.");
  await capture(page, "09-exception");
  await page
    .getByRole("button", { name: "Submit issue to ShopSure", exact: true })
    .click();
  await expect(page.getByText(/Release blocked · EX-/)).toBeVisible();
  const damaged = await snapshot(page);
  expect(damaged.parcels.find((p) => p.parcelId === "PKG-1044-A").custody).toBe(
    "COURIER",
  );
  expect(
    damaged.parcelStorageAssignments.filter(
      (a) => a.parcelId === "PKG-1044-A" && a.assignmentStatus === "ACTIVE",
    ),
  ).toHaveLength(0);
  expect(
    damaged.notifications.filter(
      (n) => n.parcelId === "PKG-1044-A" && n.type === "COLLECTION_READY",
    ),
  ).toHaveLength(0);
  const axe = await new AxeBuilder({ page })
    .include(".collect-workspace")
    .analyze();
  expect(axe.violations).toEqual([]);
  expect(errors).toEqual([]);
  await fs.writeFile(
    `${dir}/runtime.json`,
    JSON.stringify({ errors, failedRequests: network }, null, 2),
  );
});
test("physical relocation is audited and wrong-centre dialogs protect focus and custody", async ({
  page,
}) => {
  await login(page);
  await tab(page, "Parcels");
  await page.getByRole("searchbox").fill("PKG-1028-A");
  await page.getByRole("button", { name: /PKG-1028-A Shelf B-04/ }).click();
  await page
    .getByRole("button", { name: "Change storage location", exact: true })
    .click();
  await page
    .getByRole("button", { name: /^B-07 Available /, exact: true })
    .click();
  await page
    .getByLabel("I physically moved the parcel from B-04 to B-07", {
      exact: true,
    })
    .check();
  await page
    .getByRole("button", { name: "Confirm storage move", exact: true })
    .click();
  await expect(
    page.getByText("Moved from B-04 to B-07", { exact: true }),
  ).toBeVisible();
  let s = await snapshot(page);
  expect(
    s.parcelStorageAssignments.filter(
      (a) => a.parcelId === "PKG-1028-A" && a.assignmentStatus === "ACTIVE",
    ),
  ).toHaveLength(1);
  expect(s.parcels.find((p) => p.parcelId === "PKG-1028-A").shelf).toBe("B-07");
  await tab(page, "Scan");
  await page.getByRole("button", { name: "Open scanner", exact: true }).click();
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  await page
    .getByLabel("Customer collection code", { exact: true })
    .fill("COLLECT-FOREIGN-A");
  await page.getByRole("button", { name: "Verify code", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Wrong Collection Centre");
  await page.screenshot({
    path: `${dir}/wrong-centre-dialog.png`,
    scale: "css",
  });
  const axe = await new AxeBuilder({ page }).include(".cl-dialog").analyze();
  expect(axe.violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect((await snapshot(page)).custodyEvents.length).toBe(
    s.custodyEvents.length,
  );
});
test("real Chrome 67 percent review remains separate from touch emulation", async ({
  demoWorkspace,
}, testInfo) => {
  const context = await chromium.launchPersistentContext(
    testInfo.outputPath("zoom-profile"),
    {
      headless: true,
      executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
      viewport: { width: 1000, height: 940 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
      args: ["--window-size=1000,940"],
    },
  );
  try {
    const page = context.pages()[0];
    await context.addInitScript(
      (workspace) =>
        localStorage.setItem("shopsure-shared-workspace", workspace),
      demoWorkspace,
    );
    await login(page);
    const settings = await context.newPage();
    await settings.goto("chrome://settings/appearance");
    const zoom = await settings.evaluate(
      () =>
        new Promise((resolve) =>
          chrome.settingsPrivate.setDefaultZoom(0.67, () =>
            chrome.settingsPrivate.getDefaultZoom(resolve),
          ),
        ),
    );
    expect(zoom).toBe(0.67);
    await settings.close();
    await page.bringToFront();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.clearDeviceMetricsOverride");
    const metrics = await page.evaluate(() => ({
      dpr: devicePixelRatio,
      width: innerWidth,
      touch: navigator.maxTouchPoints,
    }));
    expect(metrics.dpr).toBeCloseTo(0.67, 2);
    await page.screenshot({ path: `${dir}/desktop-chrome-67-percent.png` });
    await fs.writeFile(
      `${dir}/zoom-review.json`,
      JSON.stringify({ browserZoom: zoom, ...metrics }, null, 2),
    );
  } finally {
    await context.close();
  }
});

test("ordinary staff see no demo secrets; short PIN cannot enable handover; tabs preserve list position", async ({
  page,
}) => {
  await login(page);
  const nav = page.getByRole("navigation", { name: "Collect navigation" });
  const sizes = await nav
    .getByRole("button")
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().width));
  expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThan(1);
  await tab(page, "Parcels");
  await page.getByRole("searchbox").fill("PKG-1028-A");
  await page.getByRole("button", { name: /PKG-1028-A Shelf B-04/ }).click();
  await page
    .getByRole("button", { name: "Scan customer collection code", exact: true })
    .click();
  await expect(page.getByText("Demo scan tools", { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  await page
    .getByLabel("Customer collection code", { exact: true })
    .fill("COLLECT-1028-A");
  await page.getByRole("button", { name: "Verify code", exact: true }).click();
  await expect(page.getByText("684219", { exact: false })).toHaveCount(0);
  for (const name of [
    "Confirm parcel ID",
    "Confirm package condition",
    "Confirm collector authorization",
  ])
    await page.getByLabel(name, { exact: true }).check();
  await page.getByLabel("Collector PIN", { exact: true }).fill("1028");
  await expect(
    page.getByRole("button", { name: "Confirm handover", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Collector PIN", { exact: true }).fill("684219");
  await expect(
    page.getByRole("button", { name: "Confirm handover", exact: true }),
  ).toBeEnabled();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Confirm handover", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByLabel("Confirm parcel ID", { exact: true }),
  ).toBeChecked();
  await page.getByLabel("Collector PIN", { exact: true }).fill("684219");
  await page
    .getByRole("button", { name: "Confirm handover", exact: true })
    .click();
  await page.getByRole("button", { name: "View receipt", exact: true }).click();
  await expect(page.getByText("Verified by", { exact: true })).toBeVisible();
  await tab(page, "Parcels");
  await expect(page.getByRole("searchbox")).toHaveValue("PKG-1028-A");
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  const scroll = page.locator(".cl-scroll");
  await scroll.evaluate((e) => (e.scrollTop = 300));
  const offset = await scroll.evaluate((e) => e.scrollTop);
  await tab(page, "History");
  await tab(page, "Parcels");
  expect(await scroll.evaluate((e) => e.scrollTop)).toBe(offset);
  const a11y = await new AxeBuilder({ page })
    .include(".collect-workspace")
    .analyze();
  expect(a11y.violations).toEqual([]);
});

test("camera switching and manual entry stop previous streams without claiming a read", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__premiumCameraTracks = [];
    navigator.mediaDevices.enumerateDevices = async () => [
      { kind: "videoinput", deviceId: "rear-test", label: "Rear camera" },
      { kind: "videoinput", deviceId: "front-test", label: "Front camera" },
    ];
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 640;
      canvas.getContext("2d").fillRect(0, 0, 480, 640);
      const stream = canvas.captureStream(10);
      window.__premiumCameraTracks.push(...stream.getTracks());
      return stream;
    };
  });
  await login(page);
  await page.getByRole("button", { name: "Open scanner", exact: true }).click();
  const camera = page.getByRole("combobox", { name: "Camera", exact: true });
  await expect(camera).toBeVisible();
  await camera.selectOption("front-test");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.__premiumCameraTracks.filter((t) => t.readyState === "live")
            .length,
      ),
    )
    .toBe(1);
  await page.screenshot({
    path: `${dir}/live-camera-fixture.png`,
    scale: "css",
  });
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.__premiumCameraTracks.filter((t) => t.readyState === "live")
            .length,
      ),
    )
    .toBe(0);
  await expect(
    page.getByRole("heading", { name: "Release parcel", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("Customer collection code", { exact: true }),
  ).toBeFocused();
  await page.screenshot({ path: `${dir}/manual-entry.png`, scale: "css" });
  await page
    .getByRole("button", { name: "Use camera instead", exact: true })
    .click();
  await expect(camera).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.__premiumCameraTracks.filter((t) => t.readyState === "live")
            .length,
      ),
    )
    .toBe(0);
});
