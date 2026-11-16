import type { Product } from "./state";
export const eligibleForPreview = (product: Product) =>
  ["Women", "Men"].includes(product.category) && product.status === "Published";
// Replace this boundary with a consented provider integration when available.
// This implementation only composes a local comparison; it never simulates AI.
export const tryOnPreviewService = {
  mode: "local-style-board" as const,
  create(product: Product, photo: string, color?: string) {
    if (!eligibleForPreview(product) || !photo)
      throw Error("Choose an available clothing product and a photo.");
    return {
      kind: "side-by-side" as const,
      personalPhoto: photo,
      productImage:
        (color && product.colorImages?.[color]?.[0]) || product.image,
    };
  },
};
