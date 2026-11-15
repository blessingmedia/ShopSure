// Existing real timestamps represent order transitions and analytics windows, with injectable clocks for tests.
export const listingStatuses = [
  "Draft",
  "Submitted for Review",
  "Published",
  "Changes Required",
  "Rejected",
  "Archived",
];
export const lowStockVariants = (p) =>
  p.variants.filter(
    (v) =>
      v.stock > 0 &&
      v.stock <= (v.lowStockThreshold ?? p.lowStockThreshold ?? 3),
  );
export const canEnterStudio = (user, retailers) =>
  user?.role === "retailer" &&
  retailers.some((r) => r.id === user.sellerId && r.status === "Approved");
export const studioMoney = (cents) =>
  "US$" +
  (cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export function mediaUrl(image) {
  return /^(data:image\/(png|jpeg|webp);base64,|blob:|\/)/.test(image || "")
    ? image
    : (import.meta.env?.BASE_URL || "/") + "assets/" + image;
}
export function validateListing(
  input,
  user,
  target = "Draft",
  allowedCategories = [
    "Women",
    "Men",
    "Jewelry",
    "Bags",
    "Shoes",
    "Accessories",
  ],
) {
  if (user?.role !== "retailer" || input.sellerId !== user.sellerId)
    throw Error("You can edit only your own listings.");
  if (
    !listingStatuses.includes(target) ||
    (["Published", "Changes Required"].includes(target) &&
      input.status !== "Published")
  )
    throw Error("ShopSure review is required before publication.");
  const name = String(input.name || "").trim();
  if (!name || name.length > 100)
    throw Error("Enter a product name of 1–100 characters.");
  if (!allowedCategories.includes(input.category))
    throw Error("Choose a fashion category.");
  if (
    !Number.isInteger(input.priceCents) ||
    input.priceCents <= 0 ||
    input.priceCents > 10000000
  )
    throw Error("Enter a valid price from US$0.01 to US$100,000.");
  if (
    input.originalCents != null &&
    (!Number.isInteger(input.originalCents) ||
      input.originalCents <= input.priceCents)
  )
    throw Error("Compare-at price must be greater than the selling price.");
  if (!input.image || !input.gallery?.length || input.gallery.length > 6)
    throw Error("Add 1–6 product photographs.");
  if (!input.variants?.length || !input.sizes?.length || !input.colors?.length)
    throw Error("Add at least one size and color.");
  if (
    input.lowStockThreshold != null &&
    (!Number.isInteger(input.lowStockThreshold) ||
      input.lowStockThreshold < 0 ||
      input.lowStockThreshold > 9999)
  )
    throw Error("Low-stock threshold must be a whole number from 0 to 9,999.");
  const skus = new Set(),
    combinations = new Set();
  for (const v of input.variants) {
    const combination = v.color + "|" + v.size;
    if (!v.sku || skus.has(v.sku) || combinations.has(combination))
      throw Error("Each variant must have a unique SKU and combination.");
    if (
      !input.sizes.includes(v.size) ||
      !input.colors.some((c) => c.name === v.color)
    )
      throw Error("Variant sizes and colors must match the product options.");
    if (!Number.isInteger(v.stock) || v.stock < 0 || v.stock > 9999)
      throw Error("Stock per variant must be a whole number from 0 to 9,999.");
    skus.add(v.sku);
    combinations.add(combination);
  }
  if (
    target === "Submitted for Review" &&
    !String(input.description || "").trim()
  )
    throw Error("Add a description before submitting for review.");
  return {
    ...input,
    name,
    status: target,
    price: input.priceCents / 100,
    original: input.originalCents ? input.originalCents / 100 : undefined,
  };
}
export function filterListings(
  items,
  { status = "All", query = "", sort = "newest" } = {},
) {
  return items
    .filter((p) => {
      if (
        query &&
        !`${p.name} ${p.category}`
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      )
        return false;
      if (status === "Low stock")
        return p.status === "Published" && lowStockVariants(p).length > 0;
      return (
        status === "All" || p.status === ({ Drafts: "Draft" }[status] || status)
      );
    })
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "price"
          ? a.priceCents - b.priceCents
          : sort === "stock"
            ? a.variants.reduce((s, v) => s + v.stock, 0) -
              b.variants.reduce((s, v) => s + v.stock, 0)
            : (b.createdAt || 0) - (a.createdAt || 0),
    );
}
export function fulfillmentStatus(order, sellerId) {
  if (order.smartHandoff && order.status !== "Cancelled") {
    const groups = order.fulfillmentGroups.filter(
      (g) => g.retailerId === sellerId,
    );
    if (
      groups.some(
        (g) =>
          g.availabilityStatus === "EXCEPTION" ||
          g.collectionStatus === "PARTIALLY_COLLECTED",
      )
    )
      return "Exception";
    if (
      groups.length &&
      groups.every((g) => g.collectionStatus === "COLLECTED")
    )
      return "Collected by ShopSure";
    if (groups.some((g) => g.collectionStatus === "COURIER_VERIFIED"))
      return "Collection verification pending";
  }
  if (order.status === "Cancelled") return "Cancelled";
  const f = order.fulfillment?.[sellerId];
  const legacy = {
    New: "New",
    Packing: "Available",
    Packed: "Available",
    "Ready for handoff": "Ready for ShopSure collection",
    "Handed over": "Collected by ShopSure",
  };
  if (f?.availabilityStatus === "Unavailable") return "Unavailable";
  if (f?.collectionStatus) return f.collectionStatus;
  if (f?.availabilityStatus === "Available") return "Available";
  if (f?.status) return legacy[f.status] || f.status;
  return [
    "In Transit",
    "Delivered",
    "Collected",
    "Ready for Pickup",
    "Out for Delivery",
    "Handed Over",
  ].includes(order.status)
    ? "Collected by ShopSure"
    : "New";
}
export function transitionFulfillment(
  order,
  user,
  target,
  now = Date.now(),
  unavailableSku,
) {
  if (
    user?.role !== "retailer" ||
    !order.lines.some((l) => l.sellerId === user.sellerId)
  )
    throw Error("This order is not assigned to your retailer.");
  if (["Cancelled", "Delivered", "Collected"].includes(order.status))
    throw Error("This order is closed.");
  const current = fulfillmentStatus(order, user.sellerId);
  if (
    !(current === "New" && ["Available", "Unavailable"].includes(target)) &&
    !(current === "Available" && target === "Ready for ShopSure collection")
  )
    throw Error(
      "Invalid transition. Physical collection is confirmed by logistics only.",
    );
  if (target === "Unavailable") {
    unavailableSku ||= order.lines.find(
      (l) => l.sellerId === user.sellerId,
    )?.sku;
    if (
      !order.lines.some(
        (l) => l.sellerId === user.sellerId && l.sku === unavailableSku,
      )
    )
      throw Error("Choose your assigned item to report unavailable.");
  }
  const f = order.fulfillment?.[user.sellerId] || {};
  const fulfillment = {
    ...order.fulfillment,
    [user.sellerId]: {
      ...f,
      status: target,
      ...(target === "Unavailable" ? { unavailableSku } : {}),
      availabilityStatus:
        target === "Unavailable" ? "Unavailable" : "Available",
      ...(target === "Ready for ShopSure collection"
        ? { collectionStatus: target }
        : {}),
      updatedAt: now,
      handoffRef: `HO-${order.id}-${user.sellerId}`,
      events: [...(f.events || []), { status: target, at: now }],
    },
  };
  const allAvailable = [...new Set(order.lines.map((l) => l.sellerId))].every(
    (id) => fulfillment[id]?.availabilityStatus === "Available",
  );
  const status =
    target === "Unavailable"
      ? "Cancelled"
      : allAvailable && order.status === "Placed"
        ? "Confirmed"
        : order.status;
  return {
    ...order,
    fulfillment,
    status,
    ...(target === "Unavailable"
      ? {
          exception:
            "Item unavailable. ShopSure handles customer follow-up. Demo cancellation; no real message or refund processed.",
        }
      : {}),
    events: [
      ...(order.events || []),
      ...(status !== order.status ? [{ status, at: now }] : []),
    ],
  };
}
export function confirmCourierReceipt(order, user, now = Date.now()) {
  if (order.smartHandoff)
    throw Error(
      "SmartHandoff requires both collector verification and retailer acknowledgment.",
    );
  if (user?.role !== "deliverer" || user.delivererId !== order.delivererId)
    throw Error("Assigned logistics profile required.");
  const sellers = [...new Set(order.lines.map((l) => l.sellerId))];
  if (
    ["Cancelled", "Delivered", "Collected"].includes(order.status) ||
    !sellers.every(
      (id) => fulfillmentStatus(order, id) === "Ready for ShopSure collection",
    )
  )
    throw Error("All retailer groups must be ready for ShopSure collection.");
  return {
    ...order,
    status: "Preparing",
    shipment: {
      ...order.shipment,
      status: "Collected by ShopSure",
      custodian: user.delivererId,
      collectedAt: now,
      events: [
        ...(order.shipment?.events || []),
        { status: "Collected by ShopSure", at: now },
      ],
    },
    fulfillment: Object.fromEntries(
      sellers.map((id) => [
        id,
        {
          ...order.fulfillment?.[id],
          status: "Collected by ShopSure",
          availabilityStatus: "Available",
          collectionStatus: "Collected by ShopSure",
          receivedAt: now,
          events: [
            ...(order.fulfillment?.[id]?.events || []),
            { status: "Collected by ShopSure", at: now },
          ],
        },
      ]),
    ),
    events: [...(order.events || []), { status: "Preparing", at: now }],
  };
}
export function transitionShipment(order, user, target, now = Date.now()) {
  if (order.smartHandoff)
    throw Error("Use the shipment-scoped SmartHandoff service.");
  if (user?.role !== "deliverer" || user.delivererId !== order.delivererId)
    throw Error("Assigned logistics profile required.");
  const next = {
    "Collected by ShopSure": "Packaged and labeled",
    "Packaged and labeled": "In Transit",
    "In Transit":
      order.method === "pickup" ? "Ready for Pickup" : "Out for Delivery",
    "Out for Delivery": "Delivered",
  }[order.shipment?.status];
  if (order.status === "Cancelled" || !next || next !== target)
    throw Error("Invalid shipment transition.");
  const status = target === "Packaged and labeled" ? "Preparing" : target;
  return {
    ...order,
    status,
    shipment: {
      ...order.shipment,
      status: target,
      custodian:
        target === "Delivered"
          ? "customer"
          : target === "Ready for Pickup"
            ? order.centreId
            : user.delivererId,
      events: [...(order.shipment.events || []), { status: target, at: now }],
    },
    events: [
      ...(order.events || []),
      ...(status !== order.status ? [{ status, at: now }] : []),
    ],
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
const day = 86400000;
const localDay = (time) => Math.floor((time + 7200000) / day);
export function calculateInsights(orders, sellerId, days, now = Date.now()) {
  const endDay = localDay(now),
    startDay = endDay - days + 1;
  const saleTime = (o) =>
    o.completedAt ||
    [...(o.events || [])]
      .reverse()
      .find((e) => ["Delivered", "Collected"].includes(e.status))?.at ||
    o.createdAt;
  const completed = orders.filter(
    (o) =>
      ["Delivered", "Collected"].includes(o.status) &&
      o.lines.some((l) => l.sellerId === sellerId),
  );
  const amount = (o) =>
    o.lines
      .filter((l) => l.sellerId === sellerId)
      .reduce((s, l) => s + l.qty * l.priceCents, 0);
  const current = completed.filter(
    (o) => localDay(saleTime(o)) >= startDay && localDay(saleTime(o)) <= endDay,
  );
  const previous = completed.filter(
    (o) =>
      localDay(saleTime(o)) >= startDay - days &&
      localDay(saleTime(o)) < startDay,
  );
  const revenueCents = current.reduce((s, o) => s + amount(o), 0),
    previousCents = previous.reduce((s, o) => s + amount(o), 0);
  const buyers = [...new Set(current.map((o) => o.customerId))];
  const returning = buyers.filter(
    (id) =>
      completed.filter((o) => o.customerId === id && saleTime(o) <= now)
        .length > 1,
  ).length;
  const top = new Map();
  current.forEach((o) =>
    o.lines
      .filter((l) => l.sellerId === sellerId)
      .forEach((l) => {
        const p = top.get(l.id) || {
          id: l.id,
          name: l.name,
          units: 0,
          revenueCents: 0,
        };
        p.units += l.qty;
        p.revenueCents += l.priceCents * l.qty;
        top.set(l.id, p);
      }),
  );
  return {
    revenueCents,
    orders: current.length,
    units: current.reduce(
      (s, o) =>
        s +
        o.lines
          .filter((l) => l.sellerId === sellerId)
          .reduce((n, l) => n + l.qty, 0),
      0,
    ),
    returningPercent: buyers.length
      ? Math.round((returning / buyers.length) * 100)
      : null,
    changePercent: previousCents
      ? Math.round(((revenueCents - previousCents) / previousCents) * 100)
      : null,
    previousCents,
    top: [...top.values()].sort((a, b) => b.revenueCents - a.revenueCents),
    points: Array.from({ length: days }, (_, i) => {
      const d = startDay + i;
      return {
        at: d * day - 7200000,
        value: current
          .filter((o) => localDay(saleTime(o)) === d)
          .reduce((s, o) => s + amount(o), 0),
      };
    }),
  };
}
export function validateCollection(collection, products, user) {
  if (!String(collection.name || "").trim() || collection.name.length > 60)
    throw Error("Enter a collection name of 1–60 characters.");
  if (
    user?.role !== "retailer" ||
    collection.productIds.some(
      (id) =>
        !products.some((p) => p.id === id && p.sellerId === user.sellerId),
    )
  )
    throw Error("Collections can contain only your own products.");
  return { ...collection, name: collection.name.trim() };
}

export function scheduleCollection(order, user, mode, now = Date.now()) {
  if (user?.role !== "deliverer" || user.delivererId !== order.delivererId)
    throw Error("Assigned logistics profile required.");
  if (
    !["Store collection", "Agreed ShopSure collection point"].includes(mode) ||
    ["Cancelled", "Delivered", "Collected"].includes(order.status) ||
    order.shipment?.collectedAt
  )
    throw Error("Collection cannot be scheduled.");
  if (
    ![...new Set(order.lines.map((l) => l.sellerId))].every(
      (id) => fulfillmentStatus(order, id) === "Ready for ShopSure collection",
    )
  )
    throw Error("Retailers must make goods ready first.");
  return {
    ...order,
    shipment: {
      ...order.shipment,
      status: "Collection scheduled",
      collectionMode: mode,
      collectionNote:
        mode === "Store collection"
          ? "ShopSure will collect from the retailer store; demo timing to be confirmed."
          : "ShopSure will confirm the agreed collection point and time before the retailer brings goods.",
      events: [
        ...(order.shipment?.events || []),
        { status: "Collection scheduled", at: now },
      ],
    },
  };
}
