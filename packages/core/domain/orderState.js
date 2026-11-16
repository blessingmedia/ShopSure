export const customerTimelines = {
  pickup: [
    "Placed",
    "Confirmed",
    "Preparing",
    "In Transit",
    "Ready for Pickup",
    "Collected",
  ],
  home: [
    "Placed",
    "Confirmed",
    "Preparing",
    "In Transit",
    "Out for Delivery",
    "Delivered",
  ],
};
export const trackingStatus = (status) =>
  ({ Packing: "Preparing", "Handed Over": "Preparing" })[status] || status;
export function nextOrderStatus(order) {
  const steps = customerTimelines[order.method];
  const status = trackingStatus(order.status),
    i = steps?.indexOf(status);
  if (!steps || i < 0 || i === steps.length - 1) return null;
  return steps[i + 1];
}
export const canCancelDemoOrder = (order) =>
  order.smartHandoff
    ? order.status !== "Cancelled" &&
      order.fulfillmentGroups.every(
        (g) =>
          !["COURIER_VERIFIED", "COLLECTED", "PARTIALLY_COLLECTED"].includes(
            g.collectionStatus,
          ),
      )
    : ["Placed", "Confirmed"].includes(trackingStatus(order.status));
export function transitionOrder(
  order,
  target,
  { now = Date.now(), verifiedCollection = false } = {},
) {
  if (order.smartHandoff)
    throw Error("SmartHandoff order progression requires its shared services.");
  const current = trackingStatus(order.status),
    next = nextOrderStatus(order);
  if (target === "Collected" && !verifiedCollection)
    throw Error("Collection requires assigned-centre verification.");
  if (!(target === "Cancelled" && canCancelDemoOrder(order)) && target !== next)
    throw Error(`Invalid order transition: ${current} to ${target}.`);
  if (!next && target !== "Cancelled")
    throw Error("Invalid order transition from a terminal status.");
  return {
    ...order,
    status: target,
    ...(target === "Cancelled" && order.shipment
      ? {
          shipment: {
            ...order.shipment,
            status: "Cancelled",
            events: [
              ...(order.shipment.events || []),
              { status: "Cancelled", at: now },
            ],
          },
        }
      : {}),
    events: [...(order.events || []), { status: target, at: now }],
    ...(target === "Ready for Pickup"
      ? {
          token: {
            value: `DEMO-${order.id}-${crypto.randomUUID().slice(0, 8)}`,
            expires: now + 86400000,
            used: false,
          },
        }
      : {}),
  };
}
export function collectionState(order, now = Date.now()) {
  if (order.status === "Collected" || order.token?.used) return "collected";
  if (order.status !== "Ready for Pickup" || !order.token) return "not-ready";
  return now >= order.token.expires ? "expired" : "ready";
}
