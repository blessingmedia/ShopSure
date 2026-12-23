// Rotate only the presentation of the first loaded page. The server cursor
// still belongs to the original final row, even after more pages arrive.
export function freshPage<T>(rows: T[], turn: number, size = 12) {
  const count = Math.min(size, rows.length);
  if (!turn || count < 2) return rows;
  const shift = turn % count;
  return [
    ...rows.slice(shift, count),
    ...rows.slice(0, shift),
    ...rows.slice(count),
  ];
}
export function discounted(item: {
  previous_minor?: number;
  price_minor: number;
}) {
  return (
    Number.isSafeInteger(item.previous_minor) &&
    item.previous_minor! > item.price_minor &&
    item.price_minor > 0
  );
}
export function discountLabel(item: {
  previous_minor?: number;
  price_minor: number;
  discount_percent?: number;
}) {
  if (!discounted(item)) return "";
  const percent =
    item.discount_percent ??
    Math.round(100 * (1 - item.price_minor / item.previous_minor!));
  return percent > 0 && percent < 100 ? percent + "% off" : "Reduced";
}
