// Shared demo inventory. `stock` is the compatibility view of available units.
export function inventoryVariant(v) {
  const onHand = v.onHand ?? v.stock;
  const reserved = v.reserved ?? 0;
  if (
    ![onHand, reserved].every(Number.isInteger) ||
    reserved < 0 ||
    onHand < reserved
  )
    throw Error("Inventory must contain whole, non-negative quantities.");
  return {
    ...v,
    onHand,
    reserved,
    available: onHand - reserved,
    stock: onHand - reserved,
  };
}
export function reserveInventory(state, order) {
  if (state.reservations?.[order.id]) return state;
  const quantities = new Map();
  for (const line of order.lines) {
    if (!Number.isInteger(line.qty) || line.qty < 1)
      throw Error("Invalid order quantity.");
    quantities.set(line.sku, (quantities.get(line.sku) || 0) + line.qty);
  }
  for (const [sku, qty] of quantities) {
    const product = state.catalog.find(
      (p) => p.status === "Published" && p.variants.some((v) => v.sku === sku),
    );
    const variant = product?.variants.find((v) => v.sku === sku);
    if (
      !variant ||
      variant.stockHold ||
      inventoryVariant(variant).available < qty
    )
      throw Error("Quantity exceeds available stock.");
  }
  return {
    ...state,
    catalog: state.catalog.map((p) => ({
      ...p,
      variants: p.variants.map((v) => {
        const normalized = inventoryVariant(v);
        return inventoryVariant({
          ...normalized,
          reserved: normalized.reserved + (quantities.get(v.sku) || 0),
        });
      }),
    })),
    reservations: {
      ...state.reservations,
      [order.id]: {
        status: "reserved",
        reservationId: order.reservationId || `RS-${order.id}`,
        lines: order.lines.map(({ sku, qty, orderLineId }) => ({
          sku,
          qty,
          ...(orderLineId ? { orderLineId } : {}),
        })),
      },
    },
  };
}
export function finishReservation(state, id, outcome, unavailableSku) {
  if (!["released", "collected"].includes(outcome))
    throw Error("Invalid reservation outcome.");
  if (
    unavailableSku &&
    (outcome !== "released" ||
      !state.catalog.some((p) =>
        p.variants.some((v) => v.sku === unavailableSku),
      ))
  )
    throw Error("Choose a valid unavailable SKU.");
  const reservation =
    state.reservations?.[id] ||
    (unavailableSku ? { status: "reserved", lines: [] } : undefined);
  if (reservation?.status !== "reserved") return state;
  const quantities = new Map(
    reservation.lines.map((l) => [
      l.sku,
      reservation.lines
        .filter((x) => x.sku === l.sku)
        .reduce((n, x) => n + x.qty, 0),
    ]),
  );
  return {
    ...state,
    catalog: state.catalog.map((p) => ({
      ...p,
      variants: p.variants.map((v) => {
        const normalized = inventoryVariant(v),
          qty = quantities.get(v.sku) || 0;
        return inventoryVariant({
          ...normalized,
          reserved: normalized.reserved - qty,
          onHand:
            v.sku === unavailableSku
              ? normalized.reserved - qty
              : normalized.onHand - (outcome === "collected" ? qty : 0),
        });
      }),
    })),
    reservations: {
      ...state.reservations,
      [id]: { ...reservation, status: outcome },
    },
  };
}
export function updateInventoryProduct(existing, product) {
  if (
    existing?.variants.some(
      (v) =>
        (v.reserved || 0) > 0 && !product.variants.some((x) => x.sku === v.sku),
    )
  )
    throw Error(
      "Keep variants with reserved orders until collection or cancellation.",
    );
  return {
    ...product,
    variants: product.variants.map((v) => {
      if (!Number.isInteger(v.stock) || v.stock < 0 || v.stock > 9999)
        throw Error(
          "Available quantity must be a whole number from 0 to 9,999.",
        );
      const stored = existing?.variants.find((x) => x.sku === v.sku);
      const reserved = stored?.reserved || 0;
      const onHand =
        v.stockInputMode === "onHand" ? v.onHand : v.stock + reserved;
      if (!Number.isInteger(onHand) || onHand < reserved || onHand > 9999)
        throw Error(
          "On-hand stock cannot be below reserved units. Report a stock discrepancy for ShopSure review.",
        );
      const { stockInputMode, ...variant } = v;
      return inventoryVariant({
        ...variant,
        lowStockThreshold:
          product.lowStockThreshold ?? v.lowStockThreshold ?? 3,
        stockHold: stored?.stockHold || false,
        onHand,
        reserved,
      });
    }),
  };
}

export function migrateInventorySnapshot(state, legacyStock = {}, orders = []) {
  if (state.inventorySchema === 1) return state;
  const reservations = { ...state.reservations };
  const catalog = state.catalog.map((p) => ({
    ...p,
    variants: p.variants.map((v) =>
      inventoryVariant(
        v.onHand == null ? { ...v, stock: legacyStock[v.sku] ?? v.stock } : v,
      ),
    ),
  }));
  for (const order of orders) {
    if (
      order.studioFixture ||
      reservations[order.id] ||
      !["Placed", "Confirmed", "Preparing", "Packing", "Handed Over"].includes(
        order.status,
      )
    )
      continue;
    const lines = order.lines.filter((l) =>
      catalog.some((p) => p.variants.some((v) => v.sku === l.sku)),
    );
    if (!lines.length) continue;
    for (const line of lines) {
      const variant = catalog
        .flatMap((p) => p.variants)
        .find((v) => v.sku === line.sku);
      Object.assign(
        variant,
        inventoryVariant({
          ...variant,
          onHand: variant.onHand + line.qty,
          reserved: variant.reserved + line.qty,
        }),
      );
    }
    reservations[order.id] = {
      status: "reserved",
      lines: lines.map(({ sku, qty }) => ({ sku, qty })),
    };
  }
  return { ...state, catalog, reservations, inventorySchema: 1 };
}
