import { test, expect } from "./fixtures/shared-demo.js";
import QRCode from "qrcode";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const output = "docs/verification/collect";
async function login(page) {
  await page.goto("/?collectDemo=1");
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
async function shot(page, name) {
  await fs.mkdir(output, { recursive: true });
  const scroll = page.locator(".cl-scroll");
  const previous = await scroll.evaluate((e) => e.scrollTop);
  if (previous > 0)
    await page.screenshot({ path: `${output}/${name}-actions.png` });
  await scroll.evaluate((e) => {
    e.scrollTop = 0;
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${output}/${name}.png` });
  for (const [width, height] of [
    [360, 800],
    [375, 667],
    [390, 844],
    [412, 915],
  ]) {
    await page.setViewportSize({ width, height });
    expect(await scroll.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
      true,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await scroll.evaluate((e, top) => {
    e.scrollTop = top;
  }, previous);
}
async function snapshot(page) {
  return page.evaluate(async () => {
    const { readStudioSnapshot } = await import("/src/studio/persistence.js");
    return readStudioSnapshot();
  });
}
test("Collect receives, stores, verifies and physically releases with one receipt; all screens and sizes", async ({
  page,
}) => {
  test.setTimeout(180000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  await expect(
    page.getByRole("button", { name: /8 Ready for collection/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /5 Collected today/ }),
  ).toBeVisible();
  await shot(page, "00-scan-home");
  const axe = await new AxeBuilder({ page })
    .include(".collect-workspace")
    .analyze();
  expect(axe.violations).toEqual([]);
  for (const [w, h] of [
    [360, 800],
    [375, 667],
    [390, 844],
    [412, 915],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    expect(
      await page
        .locator(".cl-scroll")
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
    ).toBe(true);
    await shot(page, `home-${w}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Receive incoming parcel", exact: true })
    .click();
  await shot(page, "04-receive-incoming");
  await page.getByLabel("Or enter parcel ID").fill("NOT-EXPECTED");
  await page
    .getByRole("button", { name: "Continue to inspection", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("receiving manifest");
  await page.getByLabel("Or enter parcel ID").fill("PKG-1043-A");
  await page
    .getByRole("button", { name: "Continue to inspection", exact: true })
    .click();
  for (const label of [
    "Correct parcel identifier",
    "Seal intact and reference matches",
    "No visible damage or discrepancies",
    "Authorized courier handoff verified",
  ])
    await page.getByLabel(label, { exact: true }).check();
  await page
    .getByRole("button", { name: "Continue to storage", exact: true })
    .click();
  await page
    .getByRole("button", { name: /^A-01 Available /, exact: true })
    .click();
  await page
    .getByLabel("Parcel physically placed on Shelf A-01", { exact: true })
    .check();
  await shot(page, "05-storage-assignment");
  await page
    .getByRole("button", { name: "Confirm received & stored", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Parcel details", exact: true }),
  ).toBeVisible();
  await shot(page, "03-parcel-details");
  let s = await snapshot(page);
  const receiptCount = s.custodyReceipts.length;
  expect(
    s.deliveryAssignments.find((a) => a.parcelId === "PKG-1043-A")
      .currentStatus,
  ).toBe("HANDOVER_COMPLETED");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Parcel details", exact: true }),
  ).toBeVisible();
  expect((await snapshot(page)).custodyReceipts.length).toBe(receiptCount);
  await tab(page, "Parcels");
  await shot(page, "02-parcels");
  await page.getByRole("searchbox").fill("PKG-1028-A");
  await page.getByRole("button", { name: /PKG-1028-A Shelf B-04/ }).click();
  await page
    .getByRole("button", { name: "Scan customer collection code", exact: true })
    .click();
  await shot(page, "01-live-scanner");
  await expect(
    page.getByRole("navigation", { name: "Collect navigation" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  for (const [code, error] of [
    ["bad", "Code not recognized"],
    ["COLLECT-FOREIGN-A", "Wrong Collection Centre"],
    ["COLLECT-EXPIRED", "expired"],
    ["INCOMING-1043-A", "Wrong code type"],
  ]) {
    await page
      .getByLabel("Customer collection code", { exact: true })
      .fill(code);
    await page
      .getByRole("button", { name: "Verify code", exact: true })
      .click();
    if (code === "COLLECT-FOREIGN-A") {
      await expect(page.getByRole("dialog")).toContainText(
        "Wrong Collection Centre",
      );
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Close", exact: true })
        .click();
    } else await expect(page.getByRole("alert")).toContainText(error);
  }
  await page.getByText("Demo scan tools", { exact: true }).click();
  const png = await QRCode.toBuffer("COLLECT-1028-A", {
    width: 600,
    margin: 4,
  });
  await page.getByLabel("Decode a QR image").setInputFiles({
    name: "collection.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(
    page.getByRole("heading", { name: "Release parcel", exact: true }),
  ).toBeVisible();
  expect(
    (await snapshot(page)).parcels.find((p) => p.parcelId === "PKG-1028-A")
      .collectStatus,
  ).toBe("READY");
  await expect(
    page.getByRole("button", { name: "Confirm handover", exact: true }),
  ).toBeDisabled();
  await shot(page, "00-collection-verification");
  for (const label of [
    "Confirm parcel ID",
    "Confirm package condition",
    "Confirm collector authorization",
  ])
    await page.getByLabel(label, { exact: true }).check();
  await page.getByLabel("Collector PIN", { exact: true }).fill("684219");
  await page
    .getByRole("button", { name: "Confirm handover", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Parcel released", exact: true }),
  ).toBeVisible();
  await shot(page, "08-release-confirmed");
  s = await snapshot(page);
  expect(s.parcels.find((p) => p.parcelId === "PKG-1028-A").collectStatus).toBe(
    "COLLECTED",
  );
  expect(s.orders.find((o) => o.id === "SS-1028").status).toBe("Collected");
  expect(
    s.custodyReceipts.filter(
      (r) => r.parcelId === "PKG-1028-A" && r.type === "RELEASED",
    ),
  ).toHaveLength(1);
  await page.getByRole("button", { name: "View receipt", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Collection receipt", exact: true }),
  ).toBeVisible();
  await tab(page, "History");
  await shot(page, "06-history");
  await tab(page, "Profile");
  await shot(page, "07-profile");
  await tab(page, "Parcels");
  await page.getByRole("searchbox").fill("PKG-1032-A");
  await page.getByRole("button", { name: /PKG-1032-A Shelf A-02/ }).click();
  await page
    .getByRole("button", { name: "Report parcel issue", exact: true })
    .click();
  await page.getByLabel("Damaged parcel", { exact: true }).check();
  await page
    .getByLabel("Additional details (optional)")
    .fill("Seal damaged, keep secured.");
  await shot(page, "09-report-exception");
  await page
    .getByRole("button", { name: "Submit issue to ShopSure", exact: true })
    .click();
  await expect(page.getByText(/Release blocked · EX-/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Release blocked · EX-/)).toBeVisible();
  s = await snapshot(page);
  expect(s.parcels.find((p) => p.parcelId === "PKG-1032-A").custody).toBe(
    "CENTRE",
  );
  expect(errors).toEqual([]);
});
test("shift protects unfinished work; offline retry, back navigation and signout preserve records", async ({
  page,
  context,
}) => {
  await login(page);
  await tab(page, "Profile");
  await page.getByRole("switch", { name: "On duty" }).click();
  await expect(page.getByRole("switch", { name: "On duty" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await page.getByRole("switch", { name: "On duty" }).click();
  await tab(page, "Scan");
  await page.getByRole("button", { name: "Open scanner", exact: true }).click();
  await page.getByText("Demo scan tools", { exact: true }).click();
  await page
    .getByRole("button", { name: "Use generated demo code", exact: true })
    .click();
  await tab(page, "Profile");
  await page.getByRole("switch", { name: "On duty" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Finish the active handover",
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Resume unfinished work" })
    .click();
  await context.setOffline(true);
  await expect(
    page.locator(".cl-operational-banner").getByText(/Connection lost/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel verification" }).click();
  // cancellation is safe locally, but cannot claim a shared write while disconnected
  await expect(page.getByRole("alert")).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Cancel verification" }).click();
  await expect(
    page.getByRole("heading", { name: "ShopSure Collect", exact: true }),
  ).toBeVisible();
  await tab(page, "Parcels");
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "ShopSure Collect", exact: true }),
  ).toBeVisible();
  await tab(page, "Profile");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Partner & staff demo", exact: true }),
  ).toBeVisible();
});
test("live decoder reads a simulated camera QR and stops tracks after detection", async ({
  page,
}) => {
  const src = await QRCode.toDataURL("COLLECT-1028-A", {
    width: 600,
    margin: 5,
  });
  await page.addInitScript((source) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 720;
      const image = new Image();
      image.src = source;
      await image.decode();
      const ctx = canvas.getContext("2d");
      const draw = () => {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 720, 720);
        ctx.drawImage(image, 180, 180, 360, 360);
      };
      draw();
      const timer = setInterval(draw, 100);
      const stream = canvas.captureStream(10);
      window.__collectTestTracks = stream.getTracks();
      for (const track of stream.getTracks())
        track.addEventListener("ended", () => clearInterval(timer));
      return stream;
    };
  }, src);
  await login(page);
  await page.getByRole("button", { name: "Open scanner", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Release parcel", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.__collectTestTracks?.every((t) => t.readyState === "ended"),
      ),
    )
    .toBe(true);
  const s = await snapshot(page);
  expect(s.parcels.find((p) => p.parcelId === "PKG-1028-A").collectStatus).toBe(
    "READY",
  );
});
test("Customer views the same centre parcel credentials and completed release receipt", async ({
  page,
}) => {
  await login(page);
  await page.getByRole("button", { name: "Open scanner", exact: true }).click();
  await page.getByText("Demo scan tools", { exact: true }).click();
  await page
    .getByRole("button", { name: "Use generated demo code", exact: true })
    .click();
  for (const label of [
    "Confirm parcel ID",
    "Confirm package condition",
    "Confirm collector authorization",
  ])
    await page.getByLabel(label, { exact: true }).check();
  await page.getByLabel("Collector PIN", { exact: true }).fill("684219");
  await page
    .getByRole("button", { name: "Confirm handover", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Parcel released", exact: true }),
  ).toBeVisible();
  await tab(page, "Profile");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("button", { name: /Tariro Demo/ }).click();
  await page
    .getByRole("button", { name: "My orders & collection QR", exact: true })
    .click();
  await page.getByRole("button", { name: /^SS-1028/ }).click();
  await expect(
    page.getByText("Collected by authorized collector", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Collection receipt: HO-/)).toBeVisible();
  await expect(
    page.getByRole("img", { name: /Collection QR for PKG-1028-A/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "← Back", exact: true }).click();
  await page.getByRole("button", { name: /^SS-1032/ }).click();
  await expect(
    page.getByRole("img", {
      name: "Collection QR for PKG-1032-A",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Collector PIN: 391746", { exact: true }),
  ).toBeVisible();
});
test("permission denial gives manual fallback and cached inventory reloads with app assets available", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    const query = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (options) =>
      options.name === "camera"
        ? Promise.resolve({ state: "denied" })
        : query(options);
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Camera permission denied", "NotAllowedError");
    };
  });
  await login(page);
  await page.getByRole("button", { name: "Open scanner", exact: true }).click();
  await expect(
    page
      .locator(".cl-camera-unavailable")
      .getByRole("heading", { name: "Camera unavailable", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  await page
    .getByLabel("Customer collection code", { exact: true })
    .fill("COLLECT-1028-A");
  await page.getByRole("button", { name: "Verify code", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Release parcel", exact: true }),
  ).toBeVisible();
  await tab(page, "Parcels");
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "onLine", { get: () => false }),
  );
  await page.route("**/_shopsure/demo-state", (route) =>
    route.abort("internetdisconnected"),
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Parcels", exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(".cl-operational-banner").getByText(/Connection lost/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /PKG-1028-A Shelf B-04/ }),
  ).toBeVisible();
  await context.setOffline(false);
});
