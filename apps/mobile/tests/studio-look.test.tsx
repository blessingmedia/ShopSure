import {
  summary,
  reorderDelta,
  swapPiece,
  pinAt,
  eligibleToPublish,
  staleDraft,
} from "../src/studio-look";
const product = (id: string, retailer_id: string, price_minor: number) => ({
  id,
  retailer_id,
  price_minor,
  available: true,
  name: id,
  image_key: null,
  photo_keys: [],
});
const items = [
  product("tee", "a", 1900),
  product("pants", "a", 2400),
  product("shoes", "b", 2800),
].map((product, i) => ({
  product,
  product_id: product.id,
  x: 0.25 + i * 0.2,
  y: 0.6,
  photo_key: null,
}));
it("replaces just one piece and requires a new tag", () => {
  expect(summary(items)).toEqual({ shops: 2, total: 7100 });
  const next = swapPiece(items, "shoes", product("new", "b", 2900));
  expect(summary(next)).toEqual({ shops: 2, total: 7200 });
  expect(next[0]).toBe(items[0]);
  expect(next[2].tagged).toBe(false);
  expect(eligibleToPublish(next)).toBe(false);
  expect(swapPiece(items, "shoes", items[0].product)).toBe(items);
});
it("prevents invalid publication, stale overwrites and out of bounds pins", () => {
  expect(pinAt(-15, 800, 300, 500)).toEqual({ x: 0, y: 1 });
  expect(eligibleToPublish(items)).toBe(true);
  expect(eligibleToPublish(items.slice(0, 1))).toBe(false);
  expect(eligibleToPublish([...items, items[1]])).toBe(false);
  expect(
    eligibleToPublish(
      items.map((r) => ({ ...r, product: { ...r.product, available: false } })),
    ),
  ).toBe(false);
  expect(staleDraft("v1", "v2")).toBe(true);
  expect(staleDraft("v1", "v1")).toBe(false);
});

it("uses measured row centres including wraps and gaps in either direction", () => {
  const rows = [
    { y: 0, height: 60 },
    { y: 66, height: 200 },
    { y: 272, height: 52 },
  ];
  expect(reorderDelta(rows, 0, 65)).toBe(0);
  expect(reorderDelta(rows, 0, 72)).toBe(1);
  expect(reorderDelta(rows, 0, 205)).toBe(2);
  expect(reorderDelta(rows, 2, -95)).toBe(-1);
  expect(reorderDelta(rows, 1, -200)).toBe(-1);
  expect(reorderDelta([undefined], 0, 100)).toBe(0);
});
