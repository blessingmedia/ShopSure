export * from "@shopsure/core/studio/domain.js";
export function mediaUrl(image) {
  return /^(data:image\/(png|jpeg|webp);base64,|blob:|\/)/.test(image || "")
    ? image
    : (import.meta.env?.BASE_URL || "/") + "assets/" + image;
}
