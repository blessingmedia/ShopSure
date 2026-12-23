import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { processImage } from "./storage.js";

test("a plain product backdrop changes while the product stays intact", async () => {
  const photo = Buffer.from(
    '<svg width="64" height="64"><rect width="64" height="64" fill="white"/><rect x="16" y="16" width="32" height="32" fill="#202020"/></svg>',
  );
  const input = await sharp(photo).png().toBuffer();
  const styled = await processImage(input, "image/png", {
    background: "#e5efff",
  });
  for (const image of [styled.main, styled.thumb]) {
    const pixels = await sharp(image).raw().toBuffer();
    assert.ok(pixels[2] > pixels[0]);
    assert.ok(pixels[(32 * 64 + 32) * 3] < 45);
  }
});

test("unsafe background replacement returns a recoverable error", async () => {
  const input = await sharp({
    create: { width: 32, height: 32, channels: 3, background: "#eee" },
  })
    .png()
    .toBuffer();
  await assert.rejects(
    processImage(input, "image/png", { background: "#ffffff" }),
    (error) =>
      error.status === 422 &&
      error.code === "photo_background_requires_plain_backdrop",
  );
});
