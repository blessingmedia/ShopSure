export type Product = {
  id: string;
  name: string;
  image_key: string | null;
  photo_keys?: string[];
  available: boolean;
  retailer_id?: string;
  seller_name?: string;
  category?: string;
  own?: boolean;
  price_minor: number;
};
export type Point = { x: number; y: number };
export type Item = Point & {
  product_id: string;
  photo_key: string | null;
  product: Product;
  tagged?: boolean;
};
export function summary(items: Item[]) {
  const sellers = items.map((i) => i.product.retailer_id);
  const prices = items.map((i) => i.product.price_minor);
  return {
    shops: sellers.every(Boolean) ? new Set(sellers).size : undefined,
    total: prices.every(Number.isSafeInteger)
      ? prices.reduce((a, b) => a + b, 0)
      : undefined,
  };
}
export function piece(product: Product, index: number): Item {
  return {
    product,
    product_id: product.id,
    photo_key: null,
    x: 0.5,
    y: (index + 1) / 7,
    tagged: false,
  };
}
export function swapPiece(items: Item[], old: string, product: Product) {
  if (items.some((i) => i.product_id === product.id)) return items;
  return items.map((i, n) => (i.product_id === old ? piece(product, n) : i));
}
export function pinAt(
  x: number,
  y: number,
  width: number,
  height: number,
): Point {
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  return { x: clamp(x / width), y: clamp(y / height) };
}
export function eligibleToPublish(items: Item[]) {
  return (
    items.length >= 2 &&
    items.length <= 6 &&
    new Set(items.map((i) => i.product_id)).size === items.length &&
    items.every((i) => i.product.available && i.tagged !== false)
  );
}
export const staleDraft = (base: string, current: string) => base !== current;

export type RowLayout = { y: number; height: number };
// Change places when the dragged centre is closer to the next row's centre.
export function reorderDelta(
  rows: (RowLayout | undefined)[],
  start: number,
  dy: number,
) {
  const row = rows[start];
  if (!row || !Number.isFinite(dy)) return 0;
  const target = row.y + row.height / 2 + dy;
  let nearest = start,
    distance = Math.abs(dy);
  rows.forEach((other, i) => {
    if (!other) return;
    const d = Math.abs(other.y + other.height / 2 - target);
    if (d < distance) {
      nearest = i;
      distance = d;
    }
  });
  return nearest - start;
}
