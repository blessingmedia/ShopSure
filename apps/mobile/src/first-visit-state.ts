export function firstRoute(guest: boolean, mode: string | null) {
  if (!guest || mode === "shop") return "shop";
  return mode === "retailer" ? "seller" : "chooser";
}

export function rankPicks<T extends { category?: string | null }>(
  products: T[],
  picks: readonly string[],
) {
  if (!picks.length) return products;
  const chosen = new Set(picks);
  return [...products].sort(
    (a, b) =>
      Number(chosen.has(b.category ?? "")) -
      Number(chosen.has(a.category ?? "")),
  );
}
