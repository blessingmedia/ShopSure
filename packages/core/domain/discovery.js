export const emptyFilters = {
  category: "All",
  minPrice: "",
  maxPrice: "",
  color: "",
  size: "",
  inStock: false,
  sort: "featured",
};
export function productBadges(p) {
  return [
    ...(Number.isInteger(p.originalCents) && p.originalCents > p.priceCents
      ? ["SALE"]
      : []),
    ...(p.isNew ? ["NEW"] : []),
  ];
}
export function filterCatalog(items, f = {}) {
  const query = (f.query || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const result = items.filter((p) => {
    if (f.category && f.category !== "All" && p.category !== f.category)
      return false;
    if (f.newOnly && !p.isNew) return false;
    const text = `${p.name} ${p.category} ${p.description}`.toLowerCase();
    if (!query.every((word) => text.includes(word))) return false;
    if (
      f.minPrice !== "" &&
      f.minPrice != null &&
      p.priceCents < Number(f.minPrice)
    )
      return false;
    if (
      f.maxPrice !== "" &&
      f.maxPrice != null &&
      p.priceCents > Number(f.maxPrice)
    )
      return false;
    return p.variants.some(
      (v) =>
        (!f.color || v.color === f.color) &&
        (!f.size || v.size === f.size) &&
        (!f.inStock || (v.stock > 0 && !v.stockHold)),
    );
  });
  return result.sort((a, b) =>
    f.sort === "price-asc"
      ? a.priceCents - b.priceCents
      : f.sort === "price-desc"
        ? b.priceCents - a.priceCents
        : f.sort === "name"
          ? a.name.localeCompare(b.name)
          : f.sort === "newest"
            ? Number(b.isNew) - Number(a.isNew)
            : 0,
  );
}
