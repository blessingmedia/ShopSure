import {
  inventoryVariant,
  reserveInventory,
  finishReservation,
} from "./inventory.js";
const nowOf = (c) => c?.now ?? Date.now();
const idOf = (c, p) => (c?.id ? c.id(p) : `${p}-${crypto.randomUUID()}`);
const copy = (s) => structuredClone(s);
const integer = (n) => Number.isInteger(n) && n >= 0;
const terminal = (s) =>
  ["COLLECTED", "PARTIALLY_COLLECTED", "CANCELLED"].includes(s);
const event = (s, type, entityId, actor, c, detail = {}) =>
  s.handoffAudit.push({
    eventId: idOf(c, "EV"),
    type,
    entityId,
    actorId: actor.id,
    at: nowOf(c),
    ...detail,
  });
function own(user, retailerId) {
  if (user?.role !== "retailer" || user.sellerId !== retailerId)
    throw Error("You can manage only your own collection.");
}
function admin(user) {
  if (!["admin", "superadmin"].includes(user?.role))
    throw Error("Authorized assignment operation required.");
}
function getBatch(s, id) {
  const b = s.pickupBatches.find((b) => b.batchId === id);
  if (!b) throw Error("Unknown pickup batch.");
  return b;
}
function orderShape(o, c) {
  const lines = o.lines.map((l, i) => ({
    ...l,
    orderLineId: l.orderLineId || `OL-${o.id}-${i + 1}`,
  }));
  const keys = [
    ...new Set(lines.map((l) => `${l.sellerId}|${l.origin || "Harare"}`)),
  ];
  return {
    ...o,
    lines,
    reservationId: o.reservationId || `RS-${o.id}`,
    fulfillmentGroups:
      o.fulfillmentGroups ||
      keys.map((key, i) => {
        const [retailerId, origin] = key.split("|");
        return {
          groupId: `FG-${o.id}-${i + 1}`,
          retailerId,
          origin,
          orderLineIds: lines
            .filter(
              (l) =>
                l.sellerId === retailerId && (l.origin || "Harare") === origin,
            )
            .map((l) => l.orderLineId),
          availabilityStatus: "PENDING",
          collectionStatus: "PENDING_COLLECTION",
          acceptedQuantities: {},
          events: [],
        };
      }),
  };
}
export function initializeSmartHandoff(s) {
  return {
    ...s,
    smartHandoffVersion: 1,
    orders: (s.orders || []).map((o) => orderShape(o)),
    pickupBatches: s.pickupBatches || [],
    custodyReceipts: s.custodyReceipts || [],
    custodyEvents: s.custodyEvents || [],
    shipments: s.shipments || [],
    parcels: s.parcels || [],
    exceptions: s.exceptions || [],
    handoffAudit: s.handoffAudit || [],
    inventoryHandoffs: s.inventoryHandoffs || {},
    batchSequence: s.batchSequence || 0,
    receiptSequence: s.receiptSequence || 0,
  };
}
export function createSmartOrder(state, input, c) {
  if (state.orders.some((o) => o.id === input.id)) return state;
  if (!input.lines?.length) throw Error("An order needs purchased items.");
  const canonicalLines = input.lines.map((line) => {
    const p = state.catalog.find(
      (p) => p.id === line.id && p.status === "Published",
    );
    const v = p?.variants.find((v) => v.sku === line.sku);
    if (
      !p ||
      !v ||
      p.sellerId !== line.sellerId ||
      v.color !== line.color ||
      v.size !== line.size
    )
      throw Error(
        "Purchased SKU must match the published product and retailer.",
      );
    return {
      ...line,
      name: p.name,
      image: p.image,
      origin: p.origin,
      priceCents: p.priceCents,
    };
  });
  const order = orderShape(
    {
      ...input,
      status: "Placed",
      events: [{ status: "Placed", at: nowOf(c) }],
      fulfillment: {},
      reservationId: `RS-${input.id}`,
      fulfillmentGroups: undefined,
      lines: canonicalLines.map((line, index) => ({
        ...line,
        orderLineId: `OL-${input.id}-${index + 1}`,
      })),
      smartHandoff: true,
    },
    c,
  );
  const stateWithReservation = reserveInventory(state, order);
  const s = {
    ...stateWithReservation,
    orders: [order, ...stateWithReservation.orders],
    shipments: [...stateWithReservation.shipments],
  };
  for (const g of order.fulfillmentGroups) {
    g.shipmentId = idOf(c, "SH");
    s.shipments.push({
      shipmentId: g.shipmentId,
      orderId: order.id,
      groupId: g.groupId,
      retailerId: g.retailerId,
      status: "AWAITING_COLLECTION",
      parcelIds: [],
      events: [],
      createdAt: nowOf(c),
    });
  }
  return s;
}
const groupProgress = (s, o, g) => {
  if (o.status === "Cancelled") return "Cancelled";
  const ship = s.shipments.find((x) => x.shipmentId === g.shipmentId);
  if (g.availabilityStatus === "EXCEPTION")
    return "ShopSure reviewing an item issue";
  if (g.collectionStatus === "PARTIALLY_COLLECTED")
    return "Partially collected by ShopSure";
  const labels = {
    AWAITING_PROCESSING: "Collected by ShopSure",
    PROCESSING: "Processing at ShopSure",
    PACKAGED: "Processing at ShopSure",
    DISPATCHED: "Dispatched",
    IN_TRANSIT: "In Transit",
    READY_FOR_PICKUP: "Ready for Pickup",
    OUT_FOR_DELIVERY: "Out for Delivery",
    COLLECTED: "Collected",
    DELIVERED: "Delivered",
  };
  if (ship && labels[ship.status]) return labels[ship.status];
  if (
    g.collectionStatus === "READY" ||
    g.collectionStatus === "COURIER_VERIFIED"
  )
    return "Preparing for ShopSure collection";
  return g.availabilityStatus === "CONFIRMED" ? "Confirmed" : "Placed";
};
const ranks = [
  "Placed",
  "Confirmed",
  "Preparing for ShopSure collection",
  "Collected by ShopSure",
  "Processing at ShopSure",
  "Dispatched",
  "In Transit",
  "Ready for Pickup",
  "Out for Delivery",
  "Collected",
  "Delivered",
];
function synchronize(s, c) {
  s.orders = s.orders.map((o) => {
    if (!o.smartHandoff || o.status === "Cancelled") return o;
    const progress = o.fulfillmentGroups.map((g) => groupProgress(s, o, g));
    const exception = progress.find(
      (p) => p.includes("issue") || p.includes("Partially"),
    );
    const status =
      exception ||
      progress.reduce((a, b) => (ranks.indexOf(a) <= ranks.indexOf(b) ? a : b));
    return {
      ...o,
      status,
      events:
        status === o.status
          ? o.events
          : [...(o.events || []), { status, at: nowOf(c) }],
    };
  });
  return s;
}
export function retailerConfirm(state, user, orderId, c) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) throw Error("Order not found.");
  own(user, user?.sellerId);
  const groups = order.fulfillmentGroups.filter(
    (g) => g.retailerId === user.sellerId,
  );
  if (!groups.length) throw Error("No assigned items.");
  if (order.status === "Cancelled") throw Error("This order is cancelled.");
  if (groups.every((g) => g.availabilityStatus === "CONFIRMED")) return state;
  const s = copy(state),
    o = s.orders.find((o) => o.id === orderId);
  for (const g of o.fulfillmentGroups.filter(
    (g) => g.retailerId === user.sellerId,
  )) {
    if (g.availabilityStatus !== "PENDING")
      throw Error("Resolve the availability exception first.");
    g.availabilityStatus = "CONFIRMED";
    g.events.push({ type: "AVAILABILITY_CONFIRMED", at: nowOf(c) });
  }
  o.fulfillment = {
    ...o.fulfillment,
    [user.sellerId]: {
      ...o.fulfillment?.[user.sellerId],
      status: "Available",
      availabilityStatus: "Available",
      events: [
        ...(o.fulfillment?.[user.sellerId]?.events || []),
        { status: "Available", at: nowOf(c) },
      ],
    },
  };
  event(s, "AVAILABILITY_CONFIRMED", orderId, user, c);
  return synchronize(s, c);
}
export function retailerReady(state, user, orderId, c) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) throw Error("Order not found.");
  own(user, user?.sellerId);
  const groups = order.fulfillmentGroups.filter(
    (g) => g.retailerId === user.sellerId,
  );
  if (!groups.length) throw Error("No assigned items.");
  if (groups.every((g) => g.collectionStatus !== "PENDING_COLLECTION"))
    return state;
  if (
    groups.some((g) => g.availabilityStatus !== "CONFIRMED") ||
    order.status === "Cancelled"
  )
    throw Error("Confirm availability first.");
  const s = copy(state),
    o = s.orders.find((o) => o.id === orderId);
  for (const g of o.fulfillmentGroups.filter(
    (g) =>
      g.retailerId === user.sellerId &&
      g.collectionStatus === "PENDING_COLLECTION",
  )) {
    let b = s.pickupBatches.find(
      (b) =>
        b.retailerId === g.retailerId &&
        b.pickupLocation.origin === g.origin &&
        !b.assignedCourierId &&
        b.status === "READY",
    );
    if (!b) {
      s.batchSequence++;
      b = {
        batchId: idOf(c, "PB"),
        reference: `PB-${String(s.batchSequence).padStart(4, "0")}`,
        retailerId: g.retailerId,
        pickupLocation: { type: "RETAILER_COLLECTION", origin: g.origin },
        collectionItems: [],
        status: "READY",
        handoffState: "PENDING_COLLECTION",
        assignedCourierId: null,
        authorizedWindow: null,
        verification: null,
        credential: null,
        custodyReceiptId: null,
        createdAt: nowOf(c),
        updatedAt: nowOf(c),
      };
      s.pickupBatches.unshift(b);
    }
    for (const line of o.lines.filter((l) =>
      g.orderLineIds.includes(l.orderLineId),
    )) {
      if (!b.collectionItems.some((i) => i.orderLineId === line.orderLineId))
        b.collectionItems.push({
          itemId: idOf(c, "CI"),
          orderId: o.id,
          orderLineId: line.orderLineId,
          groupId: g.groupId,
          retailerId: g.retailerId,
          productId: line.id,
          sku: line.sku,
          name: line.name,
          image: line.image || s.catalog.find((p) => p.id === line.id)?.image,
          color: line.color,
          size: line.size,
          expectedQuantity: line.qty,
          acceptedQuantity: 0,
          exceptionQuantity: 0,
          outstandingQuantity: line.qty,
        });
    }
    b.updatedAt = nowOf(c);
    g.collectionStatus = "READY";
    g.batchIds = [...(g.batchIds || []), b.batchId];
    g.events.push({ type: "READY_FOR_COLLECTION", at: nowOf(c) });
  }
  o.fulfillment = {
    ...o.fulfillment,
    [user.sellerId]: {
      ...o.fulfillment?.[user.sellerId],
      status: "Ready for ShopSure collection",
      collectionStatus: "Ready for ShopSure collection",
      events: [
        ...(o.fulfillment?.[user.sellerId]?.events || []),
        { status: "Ready for ShopSure collection", at: nowOf(c) },
      ],
    },
  };
  event(s, "COLLECTION_REQUESTED", o.id, user, c);
  return synchronize(s, c);
}
export function assignPickup(state, user, batchId, collectorId, window, c) {
  admin(user);
  const b = getBatch(state, batchId);
  if (b.handoffState !== "PENDING_COLLECTION" || terminal(b.status))
    throw Error("This batch cannot be reassigned.");
  if (
    !collectorId ||
    !Number.isFinite(window?.start) ||
    !Number.isFinite(window?.end) ||
    window.end <= window.start ||
    window.end <= nowOf(c)
  )
    throw Error("Choose a valid authorized collection window.");
  if (
    b.assignedCourierId === collectorId &&
    b.authorizedWindow?.start === window.start &&
    b.authorizedWindow?.end === window.end
  )
    return state;
  const s = copy(state),
    next = getBatch(s, batchId);
  next.assignedCourierId = collectorId;
  next.authorizedWindow = window;
  next.credential = {
    credentialId: idOf(c, "HC"),
    value: idOf(c, "DEMO"),
    manualCode: idOf(c, "SC")
      .replace(/[^a-z0-9]/gi, "")
      .slice(-8)
      .toUpperCase(),
    expiresAt: window.end,
    used: false,
  };
  next.updatedAt = nowOf(c);
  event(s, "COLLECTOR_ASSIGNED", batchId, user, c);
  return s;
}
export function pickupCredential(state, batchId, user, now = Date.now()) {
  const b = getBatch(state, batchId);
  own(user, b.retailerId);
  if (!b.assignedCourierId || !b.credential)
    throw Error("Awaiting assigned ShopSure collector.");
  if (b.credential.used || b.handoffState !== "PENDING_COLLECTION")
    throw Error("This pickup code has already been used.");
  if (now > b.credential.expiresAt)
    throw Error("Pickup code expired. ShopSure must renew the assignment.");
  return JSON.stringify({
    type: "SHOPSURE_PICKUP_DEMO",
    version: 1,
    batchId: b.batchId,
    credentialId: b.credential.credentialId,
    value: b.credential.value,
  });
}
export function verifyHandoff(state, user, code, acceptance, c) {
  let data;
  try {
    data = JSON.parse(code);
  } catch {
    throw Error("Invalid pickup credential.");
  }
  if (!data || typeof data !== "object")
    throw Error("Invalid pickup credential.");
  const b = getBatch(state, data.batchId);
  if (user?.role !== "collector" || user.id !== b.assignedCourierId)
    throw Error("Only the assigned collector may verify this batch.");
  if (
    data.type !== "SHOPSURE_PICKUP_DEMO" ||
    data.version !== 1 ||
    data.credentialId !== b.credential?.credentialId ||
    data.value !== b.credential?.value
  )
    throw Error("Credential does not match this pickup batch.");
  if (
    b.credential.used ||
    b.handoffState !== "PENDING_COLLECTION" ||
    terminal(b.status)
  )
    throw Error("This pickup credential has already been used.");
  if (
    nowOf(c) > b.credential.expiresAt ||
    nowOf(c) < b.authorizedWindow.start ||
    nowOf(c) > b.authorizedWindow.end
  )
    throw Error("Pickup credential expired or outside the authorized window.");
  if (
    !Array.isArray(acceptance) ||
    acceptance.length !== b.collectionItems.length ||
    new Set(acceptance.map((a) => a.itemId)).size !== acceptance.length
  )
    throw Error("Check the exact collection manifest.");
  for (const i of b.collectionItems) {
    const a = acceptance.find((a) => a.itemId === i.itemId);
    if (!a) throw Error("Check the exact collection manifest.");
    if (!integer(a.acceptedQuantity) || a.acceptedQuantity > i.expectedQuantity)
      throw Error("Accepted quantities must match the manifest limits.");
    if (a.acceptedQuantity > 0 && a.condition !== "Good")
      throw Error("Damaged goods cannot be accepted as good.");
    if (a.acceptedQuantity < i.expectedQuantity && !a.exceptionReason?.trim())
      throw Error("Record the missing or damaged item exception.");
  }
  const s = copy(state),
    next = getBatch(s, b.batchId);
  next.handoffState = "COURIER_VERIFIED";
  next.status = "VERIFICATION_PENDING";
  next.credential.used = true;
  next.verification = {
    verificationId: idOf(c, "HV"),
    collectorId: user.id,
    collectorName: user.name || "Authorized ShopSure collector",
    acceptedItems: acceptance.map((a) => ({ ...a })),
    verifiedAt: nowOf(c),
    result: "DEMO_MANIFEST_VERIFIED",
  };
  next.updatedAt = nowOf(c);
  for (const item of next.collectionItems) {
    const a = acceptance.find((a) => a.itemId === item.itemId);
    item.acceptedQuantity = a.acceptedQuantity;
    item.exceptionQuantity = item.expectedQuantity - a.acceptedQuantity;
    item.outstandingQuantity = item.exceptionQuantity;
    item.exceptionReason = a.exceptionReason || "";
    const g = s.orders
      .find((o) => o.id === item.orderId)
      .fulfillmentGroups.find((g) => g.groupId === item.groupId);
    g.collectionStatus = "COURIER_VERIFIED";
  }
  event(s, "COURIER_VERIFIED", b.batchId, user, c);
  return synchronize(s, c);
}
export function withdrawHandoffConfirmation(state, user, batchId, c) {
  const b = getBatch(state, batchId);
  if (user?.role !== "collector" || user.id !== b.assignedCourierId)
    throw Error("Only the assigned collector may withdraw confirmation.");
  if (
    terminal(b.status) ||
    b.custodyReceiptId ||
    state.custodyReceipts.some((r) => r.batchId === batchId)
  )
    throw Error(
      "The retailer has finalized this handoff. A completed handoff cannot be cancelled here.",
    );
  if (!["PENDING_COLLECTION", "COURIER_VERIFIED"].includes(b.handoffState))
    throw Error("This handoff cannot be retried in its current state.");
  if (
    b.handoffState === "PENDING_COLLECTION" &&
    !b.validatedCode &&
    !b.inspectedItems
  )
    return state;
  const s = copy(state),
    next = getBatch(s, batchId);
  const verificationId = next.verification?.verificationId;
  next.handoffState = "PENDING_COLLECTION";
  next.status = "READY";
  next.verification = null;
  next.courierStage = "AT_PICKUP";
  delete next.validatedCode;
  delete next.inspectedItems;
  next.credential = {
    ...next.credential,
    credentialId: idOf(c, "HC"),
    value: idOf(c, "DEMO"),
    manualCode: idOf(c, "SC")
      .replace(/[^a-z0-9]/gi, "")
      .slice(-8)
      .toUpperCase(),
    used: false,
  };
  for (const i of next.collectionItems) {
    i.acceptedQuantity = 0;
    i.exceptionQuantity = 0;
    i.outstandingQuantity = i.expectedQuantity;
    delete i.exceptionReason;
    const group = s.orders
      .find((o) => o.id === i.orderId)
      .fulfillmentGroups.find((g) => g.groupId === i.groupId);
    group.collectionStatus = "READY";
  }
  next.updatedAt = nowOf(c);
  event(s, "COURIER_CONFIRMATION_WITHDRAWN", batchId, user, c, {
    verificationId,
  });
  return synchronize(s, c);
}
function consumeAccepted(s, b, handoffId) {
  if (s.inventoryHandoffs[handoffId]) return;
  for (const i of b.collectionItems) {
    if (!i.acceptedQuantity) continue;
    const reservation = s.reservations[i.orderId];
    const line = reservation?.lines.find(
      (l) =>
        l.orderLineId === i.orderLineId || (!l.orderLineId && l.sku === i.sku),
    );
    const remaining = line
      ? line.qty - (line.collectedQty || 0) - (line.releasedQty || 0)
      : 0;
    if (!line || remaining < i.acceptedQuantity)
      throw Error("Accepted quantity exceeds its held reservation.");
    const product = s.catalog.find((p) => p.id === i.productId),
      v = product?.variants.find((v) => v.sku === i.sku);
    if (!v) throw Error("Reserved variant missing.");
    const n = inventoryVariant(v);
    Object.assign(
      v,
      inventoryVariant({
        ...n,
        onHand: n.onHand - i.acceptedQuantity,
        reserved: n.reserved - i.acceptedQuantity,
      }),
    );
    line.collectedQty = (line.collectedQty || 0) + i.acceptedQuantity;
    reservation.status = reservation.lines.every(
      (l) => (l.collectedQty || 0) + (l.releasedQty || 0) === l.qty,
    )
      ? "collected"
      : "partial";
  }
  s.inventoryHandoffs[handoffId] = true;
}
export function acknowledgeHandoff(state, user, batchId, c) {
  const b = getBatch(state, batchId);
  own(user, b.retailerId);
  if (b.handoffState === "COLLECTED") return state;
  if (b.handoffState !== "COURIER_VERIFIED" || !b.verification)
    throw Error("Wait for ShopSure to verify the goods first.");
  const s = copy(state),
    next = getBatch(s, batchId);
  next.handoffState = "RETAILER_ACKNOWLEDGED";
  event(s, "RETAILER_ACKNOWLEDGED", batchId, user, c);
  const handoffId = idOf(c, "HO");
  consumeAccepted(s, next, handoffId);
  s.receiptSequence++;
  const receipt = {
    receiptId: idOf(c, "HR"),
    reference: `HR-${String(s.receiptSequence).padStart(4, "0")}`,
    batchId,
    collectionReference: b.reference,
    handoffEventId: handoffId,
    retailerId: b.retailerId,
    retailerName: s.stores[b.retailerId]?.name || b.retailerId,
    collectorId: b.assignedCourierId,
    organizationId: b.organizationId || "shopsure",
    origin: b.pickupLocation.origin,
    destination: b.destination || "Kadoma Collection Centre",
    courierConfirmedAt: b.verification.verifiedAt,
    retailerConfirmedAt: nowOf(c),
    collectorName:
      b.verification.collectorName || "Authorized ShopSure collector",
    acceptedItems: next.collectionItems
      .filter((i) => i.acceptedQuantity > 0)
      .map((i) => ({ ...i })),
    exceptions: next.collectionItems
      .filter((i) => i.exceptionQuantity > 0)
      .map((i) => ({ ...i })),
    acknowledgedBy: user.id,
    timestamp: nowOf(c),
    verificationResult: "DEMO_TWO_PARTY_VERIFIED",
  };
  s.custodyReceipts.push(receipt);
  s.custodyEvents.push({
    handoffEventId: handoffId,
    batchId,
    receiptId: receipt.receiptId,
    from: { type: "retailer", id: b.retailerId },
    to: { type: "ShopSure", id: b.assignedCourierId },
    acceptedItems: receipt.acceptedItems.map((i) => ({
      orderLineId: i.orderLineId,
      sku: i.sku,
      quantity: i.acceptedQuantity,
    })),
    timestamp: nowOf(c),
  });
  next.handoffState = "COLLECTED";
  next.status = receipt.exceptions.length ? "PARTIALLY_COLLECTED" : "COLLECTED";
  next.custodyReceiptId = receipt.receiptId;
  next.updatedAt = nowOf(c);
  for (const item of next.collectionItems) {
    const o = s.orders.find((o) => o.id === item.orderId),
      g = o.fulfillmentGroups.find((g) => g.groupId === item.groupId);
    g.acceptedQuantities[item.orderLineId] =
      (g.acceptedQuantities[item.orderLineId] || 0) + item.acceptedQuantity;
    if (item.exceptionQuantity)
      s.exceptions.push({
        exceptionId: idOf(c, "EX"),
        type: "HANDOFF_DISCREPANCY",
        batchId,
        orderId: o.id,
        orderLineId: item.orderLineId,
        sku: item.sku,
        quantity: item.exceptionQuantity,
        reason: item.exceptionReason,
        status: "OPEN",
        at: nowOf(c),
      });
  }
  for (const order of s.orders.filter((o) => o.smartHandoff))
    for (const g of order.fulfillmentGroups) {
      if (!next.collectionItems.some((i) => i.groupId === g.groupId)) continue;
      const complete = order.lines
        .filter((l) => g.orderLineIds.includes(l.orderLineId))
        .every((l) => (g.acceptedQuantities[l.orderLineId] || 0) === l.qty);
      g.collectionStatus = complete ? "COLLECTED" : "PARTIALLY_COLLECTED";
      g.events.push({
        type: complete ? "COLLECTED_BY_SHOPSURE" : "PARTIAL_COLLECTION",
        at: nowOf(c),
      });
      const ship = s.shipments.find((x) => x.shipmentId === g.shipmentId);
      ship.status = complete ? "AWAITING_PROCESSING" : "PARTIAL_COLLECTION";
      ship.events.push({ status: ship.status, at: nowOf(c) });
      order.fulfillment = {
        ...order.fulfillment,
        [g.retailerId]: {
          ...order.fulfillment?.[g.retailerId],
          status: complete ? "Collected by ShopSure" : "Exception",
          collectionStatus: complete ? "Collected by ShopSure" : "Exception",
          receiptId: receipt.receiptId,
          events: [
            ...(order.fulfillment?.[g.retailerId]?.events || []),
            {
              status: complete ? "Collected by ShopSure" : "Exception",
              at: nowOf(c),
            },
          ],
        },
      };
    }
  event(s, "COLLECTED", batchId, user, c, { handoffEventId: handoffId });
  return synchronize(s, c);
}
export function cancelSmartOrder(state, user, orderId, c) {
  const o = state.orders.find((o) => o.id === orderId);
  if (
    !o ||
    o.customerId !== user?.id ||
    !["customer", "retailer"].includes(user.role)
  )
    throw Error("Own customer order required.");
  if (o.status === "Cancelled") return state;
  if (
    o.fulfillmentGroups.some((g) =>
      Object.values(g.acceptedQuantities).some((n) => n > 0),
    ) ||
    state.pickupBatches.some(
      (b) =>
        b.collectionItems.some((i) => i.orderId === orderId) &&
        b.handoffState === "COURIER_VERIFIED",
    )
  )
    throw Error(
      "ShopSure has begun physical verification. Contact ShopSure support.",
    );
  let s = copy(finishReservation(state, orderId, "released"));
  const order = s.orders.find((o) => o.id === orderId);
  order.status = "Cancelled";
  order.events.push({ status: "Cancelled", at: nowOf(c) });
  for (const b of s.pickupBatches.filter((b) => !terminal(b.status))) {
    if (!b.collectionItems.some((i) => i.orderId === orderId)) continue;
    b.collectionItems = b.collectionItems.filter((i) => i.orderId !== orderId);
    b.credential = null;
    b.assignedCourierId = null;
    b.authorizedWindow = null;
    b.updatedAt = nowOf(c);
    if (!b.collectionItems.length) b.status = "CANCELLED";
  }
  for (const ship of s.shipments.filter((x) => x.orderId === orderId))
    ship.status = "CANCELLED";
  event(s, "ORDER_CANCELLED", orderId, user, c);
  return s;
}
export function reportStockDiscrepancy(
  state,
  user,
  productId,
  sku,
  reportedOnHand,
  reason,
  c,
) {
  const p = state.catalog.find((p) => p.id === productId);
  own(user, p?.sellerId);
  const v = p?.variants.find((v) => v.sku === sku);
  if (!v || !integer(reportedOnHand) || !reason?.trim())
    throw Error("Enter a whole stock count and discrepancy reason.");
  const existing = state.exceptions.find(
    (e) => e.type === "STOCK_COUNT" && e.sku === sku && e.status === "OPEN",
  );
  if (existing) return state;
  const s = copy(state);
  s.catalog
    .find((p) => p.id === productId)
    .variants.find((v) => v.sku === sku).stockHold = true;
  s.exceptions.push({
    exceptionId: idOf(c, "EX"),
    type: "STOCK_COUNT",
    retailerId: user.sellerId,
    productId,
    sku,
    reportedOnHand,
    reserved: inventoryVariant(v).reserved,
    reason: reason.trim(),
    status: "OPEN",
    at: nowOf(c),
  });
  event(s, "STOCK_DISCREPANCY", sku, user, c);
  return s;
}
export function advanceGroupShipment(state, user, shipmentId, target, c) {
  if (
    !(user?.role === "fulfillment" && user.shipmentIds?.includes(shipmentId)) &&
    !(user?.role === "admin" && user.demo === true)
  )
    throw Error("Assigned fulfillment operation required.");
  const ship = state.shipments.find((x) => x.shipmentId === shipmentId);
  if (!ship) throw Error("Unknown shipment.");
  const order = state.orders.find((o) => o.id === ship.orderId);
  const next = {
    AWAITING_PROCESSING: "PROCESSING",
    PROCESSING: "PACKAGED",
    PACKAGED: "DISPATCHED",
    DISPATCHED: "IN_TRANSIT",
    IN_TRANSIT:
      order.method === "pickup" ? "READY_FOR_PICKUP" : "OUT_FOR_DELIVERY",
    READY_FOR_PICKUP: "COLLECTED",
    OUT_FOR_DELIVERY: "DELIVERED",
  }[ship.status];
  if (!next || next !== target)
    throw Error("Invalid shipment transition; complete collection first.");
  const s = copy(state),
    shipment = s.shipments.find((x) => x.shipmentId === shipmentId);
  shipment.status = target;
  shipment.events.push({ status: target, at: nowOf(c) });
  if (target === "PACKAGED") {
    const parcelId = idOf(c, "PA");
    s.parcels.push({
      parcelId,
      shipmentId,
      groupId: ship.groupId,
      createdAt: nowOf(c),
      status: "PACKAGED",
    });
    shipment.parcelIds.push(parcelId);
  }
  event(s, "SHIPMENT_" + target, shipmentId, user, c);
  return synchronize(s, c);
}
export function customerTracking(state, order) {
  return {
    status: order.status,
    groups: order.fulfillmentGroups.map((g, index) => ({
      groupId: g.groupId,
      label:
        order.fulfillmentGroups.length > 1
          ? `Delivery group ${index + 1}`
          : "Your delivery",
      status: groupProgress(state, order, g),
      items: order.lines
        .filter((l) => g.orderLineIds.includes(l.orderLineId))
        .map((l) => ({
          name: l.name,
          color: l.color,
          size: l.size,
          quantity: l.qty,
          acceptedQuantity: g.acceptedQuantities[l.orderLineId] || 0,
        })),
      events: g.events.map((e) => ({ type: e.type, at: e.at })),
      shipment: state.shipments.find((x) => x.shipmentId === g.shipmentId)
        ?.status,
    })),
  };
}
export const HandoffVerificationService = {
  getCredential: pickupCredential,
  assignPickup,
  verify: verifyHandoff,
  acknowledge: acknowledgeHandoff,
  withdrawConfirmation: withdrawHandoffConfirmation,
  getAssignedBatches: assignedPickupBatches,
  getManifest: collectionManifest,
};
export const PickupBatchService = {
  markReady: retailerReady,
  assign: assignPickup,
};
export const OrderService = {
  place: createSmartOrder,
  cancel: cancelSmartOrder,
};
export const RetailerFulfillmentService = {
  confirm: retailerConfirm,
  ready: retailerReady,
};
export const ShipmentService = { advance: advanceGroupShipment };
export const TrackingService = { forOrder: customerTracking };

export function reportAvailabilityIssue(state, user, orderId, sku, reason, c) {
  const order = state.orders.find((o) => o.id === orderId);
  if (
    !order ||
    !order.lines.some((l) => l.sellerId === user?.sellerId && l.sku === sku)
  )
    throw Error("Choose your own assigned SKU.");
  own(user, user.sellerId);
  if (
    order.fulfillmentGroups.some(
      (g) =>
        g.retailerId === user.sellerId &&
        g.collectionStatus !== "PENDING_COLLECTION",
    )
  )
    throw Error(
      "Contact ShopSure to resolve a collection already in progress.",
    );
  if (order.status === "Cancelled") throw Error("This order is cancelled.");
  if (!reason?.trim()) throw Error("Add an item issue reason.");
  if (
    order.fulfillmentGroups.some(
      (g) =>
        g.retailerId === user.sellerId && g.availabilityStatus === "EXCEPTION",
    )
  )
    return state;
  const line = order.lines.find(
    (l) => l.sellerId === user.sellerId && l.sku === sku,
  );
  let s = reportStockDiscrepancy(state, user, line.id, sku, 0, reason, c);
  s = copy(s);
  const o = s.orders.find((o) => o.id === orderId);
  for (const g of o.fulfillmentGroups.filter(
    (g) => g.retailerId === user.sellerId,
  )) {
    g.availabilityStatus = "EXCEPTION";
    g.events.push({ type: "AVAILABILITY_ISSUE", at: nowOf(c) });
  }
  s.exceptions.push({
    exceptionId: idOf(c, "EX"),
    type: "AVAILABILITY_ISSUE",
    orderId,
    retailerId: user.sellerId,
    sku,
    reason: reason.trim(),
    status: "OPEN",
    at: nowOf(c),
  });
  event(s, "AVAILABILITY_ISSUE", orderId, user, c);
  return synchronize(s, c);
}
export const CustodyEventService = {
  receiptsForRetailer(state, user) {
    own(user, user.sellerId);
    return state.custodyReceipts.filter((r) => r.retailerId === user.sellerId);
  },
  receipt(state, user, id) {
    const receipt = state.custodyReceipts.find((r) => r.receiptId === id);
    if (!receipt) throw Error("Receipt not found.");
    if (user?.role === "retailer") own(user, receipt.retailerId);
    else if (user?.role !== "collector" || user.id !== receipt.collectorId)
      admin(user);
    return receipt;
  },
};

export function assignedPickupBatches(state, user) {
  if (user?.role !== "collector") throw Error("Collector profile required.");
  return state.pickupBatches.filter((b) => b.assignedCourierId === user.id);
}
export function collectionManifest(state, user, batchId) {
  const batch = getBatch(state, batchId);
  if (user?.role === "retailer") own(user, batch.retailerId);
  else if (user?.role === "collector") {
    if (user.id !== batch.assignedCourierId)
      throw Error("Assigned collector required.");
  } else admin(user);
  return batch;
}
