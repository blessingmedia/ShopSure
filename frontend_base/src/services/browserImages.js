import { ASSET } from "../data/catalog";
import manifest from "../data/imageManifest.json";
import { mediaUrl } from "../studio/domain";
import { readDemo, writeDemo } from "../domain/commerce";
import { describePixels, rankVisualMatches } from "./visualFeatures";
const SIZE = 32,
  MAX_BYTES = 10 * 1024 * 1024;
export function validateImageFile(file) {
  if (!file) throw Error("Choose an image to begin.");
  if (
    !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)
  )
    throw Error(
      "Choose a JPEG, PNG, WebP or AVIF photo. HEIC and SVG are not supported in this browser demo.",
    );
  if (file.size > MAX_BYTES) throw Error("Choose an image smaller than 10 MB.");
  if (!file.size) throw Error("This image file is empty.");
}
export async function decodeImage(url, signal) {
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
  const image = new Image();
  image.decoding = "async";
  await new Promise((resolve, reject) => {
    const abort = () => {
      image.src = "";
      reject(new DOMException("Cancelled", "AbortError"));
    };
    signal?.addEventListener("abort", abort, { once: true });
    image.onload = () => {
      signal?.removeEventListener("abort", abort);
      resolve();
    };
    image.onerror = () => {
      signal?.removeEventListener("abort", abort);
      reject(Error("This image could not be decoded. Try another photo."));
    };
    image.src = url;
  });
  if (image.naturalWidth * image.naturalHeight > 40_000_000)
    throw Error(
      "Image dimensions are too large. Choose a photo below 40 megapixels.",
    );
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context)
    throw Error("Local image processing is unavailable in this browser.");
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0, SIZE, SIZE);
  const descriptor = describePixels(
    context.getImageData(0, 0, SIZE, SIZE).data,
    SIZE,
    SIZE,
  );
  image.src = "";
  return descriptor;
}
let cachedIndex = null, cachedSignature = "";
export async function getCatalogFeatures({
  signal,
  onProgress = () => {},
  catalog,
} = {}) {
  const files = catalog ? catalog.flatMap(p => (p.gallery || [p.image]).map((image,i) => ({id:p.id,file:image,cacheName:`${p.id}-${i}`,fingerprint:manifest.find(m=>m.productId===p.id)?.files.find(f=>f.file===image)?.fingerprint || String(p.updatedAt || 0)}))) : manifest.flatMap(p=>p.files.map(file=>({id:p.productId,...file})));
  const signature = files.map(f=>(f.cacheName||f.file)+"@"+f.fingerprint).join("|");
  if (cachedIndex && signature === cachedSignature) {
    onProgress(1);
    return cachedIndex;
  }
  const stored = readDemo("visual-descriptors-v1", {}),
    index = [];
  let complete = 0;
  // Decode sequentially to bound peak bitmap memory on lower-end phones.
  for (const file of files) {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    const key = (file.cacheName || file.file) + "@" + file.fingerprint;
    let descriptor = stored[key];
    if (!descriptor?.hist || descriptor.hist.length !== 64) {
      try {
        descriptor = await decodeImage(mediaUrl(file.file), signal);
        stored[key] = descriptor;
      } catch (error) {
        if (error.name === "AbortError") throw error;
        complete++;
        onProgress(complete / files.length);
        continue;
      }
    }
    index.push({ id: file.id, image: file.file, descriptor });
    complete++;
    onProgress(complete / files.length);
    if (complete % 4 === 0)
      await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  if (!index.length)
    throw Error("Catalog photos are unavailable. Reload and try again.");
  writeDemo("visual-descriptors-v1", stored);
  cachedIndex = index;
  cachedSignature = signature;
  return index;
}
export async function matchImage(file, { signal, onProgress, catalog } = {}) {
  validateImageFile(file);
  const url = URL.createObjectURL(file);
  try {
    const query = await decodeImage(url, signal),
      index = await getCatalogFeatures({ signal, onProgress, catalog });
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    return rankVisualMatches(query, index);
  } finally {
    URL.revokeObjectURL(url);
  }
}
