import { test, expect, chromium } from "./fixtures/shared-demo.js";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import QRCode from "qrcode";
test("camera stream decodes the actual generated QR and releases tracks on navigation", async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: true })
    .click();
  await page.getByRole("button", { name: /Tawanda Moyo/ }).click();
  await page.getByRole("button", { name: "Load shared courier demo" }).click();
  await page
    .getByRole("button", { name: "View assignment", exact: true })
    .click();
  await page
    .getByRole("button", { name: "I’m at pickup · begin verification" })
    .click();
  const payload = await page.evaluate(async () => {
    const { readStudioSnapshot } = await import("/src/studio/persistence.js");
    const s = await readStudioSnapshot();
    const b = s.pickupBatches.find(
      (b) => b.assignedCourierId === "deliverer-demo",
    );
    return JSON.stringify({
      type: "SHOPSURE_PICKUP_DEMO",
      version: 1,
      batchId: b.batchId,
      credentialId: b.credential.credentialId,
      value: b.credential.value,
    });
  });
  const state = await page.context().storageState({ indexedDB: true });
  const dir = mkdtempSync(join(tmpdir(), "shopsure-camera-")),
    png = join(dir, "qr.png"),
    feed = join(dir, "camera.y4m");
  await writeFileSync(
    png,
    await QRCode.toBuffer(payload, { width: 280, margin: 4 }),
  );
  execFileSync("python", [
    "-c",
    "from PIL import Image; import sys; im=Image.new('RGB',(640,480),'white'); qr=Image.open(sys.argv[1]).convert('RGB'); im.paste(qr,((640-qr.width)//2,(480-qr.height)//2)); y=im.convert('YCbCr').split()[0].tobytes(); uv=bytes([128])*(640*480//4); f=open(sys.argv[2],'wb'); f.write(b'YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420jpeg\\n'); [(f.write(b'FRAME\\n'),f.write(y+uv+uv)) for _ in range(30)]; f.close()",
    png,
    feed,
  ]);
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--use-file-for-fake-video-capture=" + feed,
    ],
  });
  try {
    const context = await browser.newContext({
      storageState: state,
      viewport: { width: 390, height: 844 },
      permissions: ["camera"],
    });
    await context.addInitScript(() => {
      const original = navigator.mediaDevices.getUserMedia.bind(
        navigator.mediaDevices,
      );
      window.__cameraTracks = [];
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        const stream = await original(constraints);
        window.__cameraTracks.push(...stream.getTracks());
        return stream;
      };
    });
    const cameraPage = await context.newPage();
    await cameraPage.goto("http://127.0.0.1:5173/");
    await expect(
      cameraPage.getByRole("heading", {
        name: "Demo pickup code verified",
        exact: true,
      }),
    ).toBeVisible({ timeout: 45000 });
    expect(
      await cameraPage.evaluate(() => window.__cameraTracks.length),
    ).toBeGreaterThan(0);
    await expect
      .poll(() =>
        cameraPage.evaluate(() =>
          window.__cameraTracks.every((t) => t.readyState === "ended"),
        ),
      )
      .toBe(true);
    await cameraPage.screenshot({
      path: "docs/verification/courier-camera-decoded-390.png",
    });
  } finally {
    await browser.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
