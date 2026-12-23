import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { HttpError } from "./identity.js";
import { replaceProductBackground } from "./product-photo-background.js";

export const maxUploadBytes = 5 * 1024 * 1024;
const formats = new Map([
  ["image/jpeg", "jpeg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

let active = 0;

export async function processImage(
  input,
  mime,
  { thumbnail = true, background } = {},
) {
  if (!formats.has(mime) || input.byteLength === 0)
    throw new HttpError(415, "unsupported_image");
  if (input.byteLength > maxUploadBytes)
    throw new HttpError(413, "body_too_large");
  if (active >= 2) throw new HttpError(503, "image_processing_busy");
  active++;
  try {
    const image = sharp(input, {
      limitInputPixels: 12_000_000,
      failOn: "warning",
    });
    const meta = await image.metadata();
    if (meta.format !== formats.get(mime) || (meta.pages ?? 1) !== 1)
      throw new Error("Image format does not match the upload");
    const oriented = image
      .clone()
      .rotate()
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true });
    const prepared = background
      ? await replaceProductBackground(oriented, background)
      : oriented;
    const main = await prepared.webp({ quality: 82 }).toBuffer();
    const thumb = thumbnail
      ? await (background ? sharp(main) : image.rotate())
          .resize(320, 320, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 76 })
          .toBuffer()
      : undefined;
    return { main, thumb };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(415, "unsupported_image");
  } finally {
    active--;
  }
}

export function createLocalStorage(root) {
  async function store(input, mime) {
    const { main, thumb } = await processImage(input, mime);
    const key = randomUUID();
    const folder = join(root, key);
    let created = false;
    try {
      await mkdir(folder, { mode: 0o750 });
      created = true;
      await writeFile(join(folder, "main.webp"), main, {
        flag: "wx",
        mode: 0o640,
      });
      await writeFile(join(folder, "thumb.webp"), thumb, {
        flag: "wx",
        mode: 0o640,
      });
      return key;
    } catch (error) {
      if (created) await rm(folder, { recursive: true, force: true });
      throw error;
    }
  }

  return {
    store,
    ready: () => access(root, constants.R_OK | constants.W_OK | constants.X_OK),
    async read(key, variant) {
      if (!/^[0-9a-f-]{36}$/.test(key) || !["main", "thumb"].includes(variant))
        throw new HttpError(404, "not_found");
      try {
        return await readFile(join(root, key, `${variant}.webp`));
      } catch (error) {
        if (error.code === "ENOENT") throw new HttpError(404, "not_found");
        throw error;
      }
    },
  };
}
