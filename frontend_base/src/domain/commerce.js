import { transitionOrder, nextOrderStatus } from "./orderState.js";
import { shippingConfig } from "../data/config.js";
export function quoteShipping(groups, destination, config = shippingConfig) {
  if (
    config.routeKm[destination] === undefined ||
    groups.some((g) => config.routeKm[g.origin] === undefined)
  )
    return {
      error: "No demo road-distance quotation available.",
      groups: [],
      cents: 0,
    };
  const quoted = groups.map((g) => {
    const distanceKm = Math.abs(
      config.routeKm[g.origin] - config.routeKm[destination],
    );
    return {
      ...g,
      distanceKm,
      cents: Math.round((distanceKm * config.rateMilliDollars) / 10),
    };
  });
  return { groups: quoted, cents: quoted.reduce((s, g) => s + g.cents, 0) };
}
export function resolveVariant(p, choice) {
  if (!choice.size) throw Error("Choose a size before adding to your bag.");
  if (!choice.color) throw Error("Choose a color.");
  const v = p.variants.find(
    (v) => v.size === choice.size && v.color === choice.color,
  );
  if (!v || v.stockHold || v.stock < 1)
    throw Error("This combination is out of stock.");
  return v;
}
export function addLine(cart, p, choice, qty = 1) {
  const v = resolveVariant(p, choice);
  const line = cart.find((l) => l.sku === v.sku);
  if (!Number.isInteger(qty) || qty < 1 || qty + (line?.qty || 0) > v.stock)
    throw Error("Quantity exceeds available stock.");
  return line
    ? cart.map((l) => (l.sku === v.sku ? { ...l, qty: l.qty + qty } : l))
    : [
        ...cart,
        { id: p.id, sku: v.sku, key: v.sku, color: v.color, size: v.size, qty },
      ];
}
export function validateCart(cart, products) {
  return cart.flatMap((l) => {
    const p = products.find((p) => p.id === l.id),
      v = p?.variants.find((v) => v.sku === l.sku);
    return !v ||
      v.stockHold ||
      v.color !== l.color ||
      v.size !== l.size ||
      !Number.isInteger(l.qty) ||
      l.qty < 1 ||
      l.qty > v.stock
      ? [`${p?.name || "Unavailable item"}: review stock or variant.`]
      : [];
  });
}
export function fulfillmentGroups(cart, products) {
  const groups = new Map();
  cart.forEach((l) => {
    const p = products.find((p) => p.id === l.id);
    if (p) {
      const key = p.sellerId + "-" + p.origin;
      if (!groups.has(key))
        groups.set(key, {
          key,
          sellerId: p.sellerId,
          origin: p.origin,
          lines: [],
        });
      groups.get(key).lines.push(l);
    }
  });
  return [...groups.values()];
}
export const subtotalCents = (cart, products) =>
  cart.reduce(
    (s, l) =>
      s + (products.find((p) => p.id === l.id)?.priceCents || 0) * l.qty,
    0,
  );
export { registerCustomer } from "../services/authMock.js";
export const canAccess = (user, role) => !!user && user.role === role;
export function redeemToken(orders, value, centreId, now = Date.now()) {
  const order = orders.find((o) => o.token?.value === value.trim());
  if (!order) return { error: "Unknown collection code." };
  if (order.centreId !== centreId)
    return { error: "Code belongs to another pickup centre." };
  if (order.token.used) return { error: "This code has already been used." };
  if (now >= order.token.expires)
    return { error: "This code has expired. Ask ShopSure support." };
  if (order.status !== "Ready for Pickup")
    return { error: "Order is not ready for collection." };
  return {
    order: {
      ...order,
      status: "Collected",
      ...(order.shipment
        ? {
            shipment: {
              ...order.shipment,
              status: "Collected",
              custodian: "customer",
              events: [
                ...(order.shipment.events || []),
                { status: "Collected", at: now },
              ],
            },
          }
        : {}),
      token: { ...order.token, used: true },
      events: [...(order.events || []), { status: "Collected", at: now }],
    },
  };
}
export function advanceOrder(order, now = Date.now()) {
  const next = nextOrderStatus(order);
  if (!next || next === "Collected") return order;
  return transitionOrder(order, next, { now });
}
const tabScopedDemoKeys = new Set([
  "customer-session",
  "workspace",
  "studio-route",
]);
function demoStorage(key) {
  if (!tabScopedDemoKeys.has(key) || typeof sessionStorage === "undefined")
    return localStorage;
  const name = "shopsure-demo-v2-" + key;
  if (sessionStorage.getItem(name) === null) {
    const legacy = localStorage.getItem(name);
    sessionStorage.setItem(name, legacy === null ? "null" : legacy);
  }
  return sessionStorage;
}
export function readDemo(key, fallback) {
  try {
    const v = JSON.parse(demoStorage(key).getItem("shopsure-demo-v2-" + key));
    if (v == null) return fallback;
    if (Array.isArray(fallback) && !Array.isArray(v)) return fallback;
    if (
      fallback &&
      typeof fallback === "object" &&
      !Array.isArray(fallback) &&
      (typeof v !== "object" || Array.isArray(v))
    )
      return fallback;
    return v;
  } catch {
    return fallback;
  }
}
export function writeDemo(key, value) {
  try {
    const serialized = JSON.stringify(value);
    demoStorage(key).setItem("shopsure-demo-v2-" + key, serialized);
    if (tabScopedDemoKeys.has(key))
      localStorage.setItem("shopsure-demo-v2-" + key, serialized);
    return true;
  } catch {
    return false;
  }
}
