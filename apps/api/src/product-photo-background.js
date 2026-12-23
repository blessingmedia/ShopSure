import sharp from "sharp";
import { HttpError } from "./identity.js";

export const productBackgrounds = {
  white: "#ffffff",
  stone: "#eae6df",
  blue: "#e5efff",
};

// A flat background must connect to the outer edge. Enclosed areas of
// the same colour belong to the product and stay intact.
export async function replaceProductBackground(image, background) {
  const {
    data,
    info: { width, height },
  } = await image
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const count = width * height;
  const corners = [0, width - 1, count - width, count - 1].map((p) => p * 4);
  if (corners.every((offset) => data[offset + 3] === 255)) {
    const colour = [data[0], data[1], data[2]];
    function similar(pixel, tolerance) {
      const offset = pixel * 4;
      return (
        Math.abs(data[offset] - colour[0]) <= tolerance &&
        Math.abs(data[offset + 1] - colour[1]) <= tolerance &&
        Math.abs(data[offset + 2] - colour[2]) <= tolerance
      );
    }
    if (corners.some((offset) => !similar(offset / 4, 18)))
      throw new HttpError(422, "photo_background_requires_plain_backdrop");
    const visited = new Uint8Array(count);
    const queue = new Uint32Array(count);
    let length = 0;
    function visit(pixel) {
      if (visited[pixel]) return;
      visited[pixel] = 1;
      if (similar(pixel, 25)) queue[length++] = pixel;
    }
    visit(0);
    for (let index = 0; index < length; index++) {
      const pixel = queue[index];
      data[pixel * 4 + 3] = 0;
      if (pixel % width > 0) visit(pixel - 1);
      if (pixel % width < width - 1) visit(pixel + 1);
      if (pixel >= width) visit(pixel - width);
      if (pixel < count - width) visit(pixel + width);
    }
    if (length < count * 0.05 || length > count * 0.92)
      throw new HttpError(422, "photo_background_requires_plain_backdrop");
  }
  return sharp(data, { raw: { width, height, channels: 4 } }).flatten({
    background,
  });
}
