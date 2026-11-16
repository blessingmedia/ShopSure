// Existing real clocks enforce handoff windows; canonical grants add revocation without changing custody rules.
import { requirePlatformAccess } from "./platformAccess.js";
import * as Smart from "./smartHandoff.js";
import { syncCollectIncoming } from "./collect.js";
import { inventoryVariant } from "./inventory.js";

export const organizations = [
  {
    organizationId: "shopsure",
    organizationName: "ShopSure Logistics",
    organizationType: "INTERNAL",
    operationalStatus: "ACTIVE",
    approvalState: "APPROVED",
    supportedServiceAreas: [
      "Harare",
      "Norton",
      "Chegutu",
      "Kadoma",
      "Kwekwe",
      "Gweru",
    ],
    permittedCapabilities: [
      "RETAILER_PICKUP",
      "HUB_DROPOFF",
      "HUB_COLLECTION",
      "INTER_HUB_TRANSFER",
      "PICKUP_CENTRE_DELIVERY",
      "CUSTOMER_DELIVERY",
    ],
  },
  {
    organizationId: "demo-carrier",
    organizationName: "Greenway Demo Transport (fictional)",
    organizationType: "CONTRACTED",
    operationalStatus: "ACTIVE",
    approvalState: "APPROVED",
    supportedServiceAreas: ["Harare", "Kadoma"],
    permittedCapabilities: ["RETAILER_PICKUP", "HUB_DROPOFF"],
  },
];
export const courierProfiles = [
  {
    id: "deliverer-demo",
    role: "deliverer",
    name: "Tawanda Moyo",
    organizationId: "shopsure",
    staffReference: "CR-024",
    invitationStatus: "ACCEPTED",
    accountStatus: "ACTIVE",
    assignedCorridors: ["Harare → Gweru"],
    permissions: organizations[0].permittedCapabilities,
  },
  {
    id: "contract-courier-demo",
    role: "deliverer",
    name: "Rudo Demo",
    organizationId: "demo-carrier",
    staffReference: "DEMO-002",
    invitationStatus: "ACCEPTED",
    accountStatus: "ACTIVE",
    assignedCorridors: ["Harare → Kadoma"],
    permissions: organizations[1].permittedCapabilities,
  },
];
export function profileFor(user) {
  const p = courierProfiles.find((p) => p.id === user?.id);
  if (
    user?.role !== "deliverer" ||
    !p ||
    p.accountStatus !== "ACTIVE" ||
    p.invitationStatus !== "ACCEPTED"
  )
    throw Error("Invited, active courier access required.");
  return p;
}
export function authorize(s, user, id) {
  requirePlatformAccess(s, user);
  const p = profileFor(user),
    org = (s.deliveryOrganizations || organizations).find(
      (o) => o.organizationId === p.organizationId,
    );
  if (org?.operationalStatus !== "ACTIVE")
    throw Error("Your organization is suspended. Contact ShopSure Operations.");
  const a = assignmentsFor(s, user).find((a) => a.assignmentId === id);
  if (
    !a ||
    a.organizationId !== p.organizationId ||
    !p.permissions.includes(a.assignmentType) ||
    !org.permittedCapabilities.includes(a.assignmentType)
  )
    throw Error(
      "This assignment is not authorized for your courier and organization.",
    );
  if (a.currentStatus === "CANCELLED")
    throw Error("This assignment was canceled. Contact Operations.");
  return a;
}
export function assignmentsFor(s, user) {
  requirePlatformAccess(s, user);
  const p = profileFor(user);
  const pickups = (s.pickupBatches || [])
    .filter(
      (b) =>
        b.assignedCourierId === p.id &&
        (!b.organizationId
          ? p.organizationId === "shopsure"
          : b.organizationId === p.organizationId),
    )
    .map((b) => ({
      assignmentId: b.batchId,
      organizationId: b.organizationId || "shopsure",
      assignedCourierId: p.id,
      pickupBatchId: b.batchId,
      reference: b.collectionItems[0]?.orderId || b.reference,
      retailerName: s.stores[b.retailerId]?.name || b.retailerId,
      assignmentType: "RETAILER_PICKUP",
      origin: b.pickupLocation.origin + " Dispatch",
      destination: b.destination || "Kadoma Collection Centre",
      authorizedWindow: b.authorizedWindow,
      batch: b,
      currentStatus:
        b.status === "CANCELLED"
          ? "CANCELLED"
          : b.handoffState === "COLLECTED"
            ? "HANDOVER_COMPLETED"
            : b.handoffState === "COURIER_VERIFIED"
              ? "COURIER_ACCEPTED"
              : b.courierStage || "ASSIGNED",
    }));
  return [
    ...pickups,
    ...(s.deliveryAssignments || []).filter(
      (a) =>
        a.assignedCourierId === p.id && a.organizationId === p.organizationId,
    ),
  ];
}
const online = (c) => {
  if (c?.online === false)
    throw Error(
      "Pending verification — reconnect to complete. Your draft is saved.",
    );
};
const actor = (user) => ({
  id: profileFor(user).id,
  name: profileFor(user).name,
  role: "collector",
});
export function arrival(s, user, id) {
  const a = authorize(s, user, id);
  if (a.currentStatus !== "ASSIGNED") return s;
  const n = structuredClone(s);
  n.pickupBatches.find((b) => b.batchId === id).courierStage = "AT_PICKUP";
  return n;
}
export function resolveCode(s, a, code) {
  if (code.trim().startsWith("{")) {
    let d;
    try {
      d = JSON.parse(code);
    } catch {
      throw Error("Invalid pickup code. Ask the retailer for a new code.");
    }
    if (d.batchId !== a.pickupBatchId)
      throw Error("Wrong batch. Scan the code for this assignment.");
    return code;
  }
  const b = a.batch;
  if (
    code.trim() !== b?.credential?.value &&
    code.trim().toUpperCase() !== b?.credential?.manualCode
  )
    throw Error("Invalid pickup code. Ask the retailer for a new code.");
  return JSON.stringify({
    type: "SHOPSURE_PICKUP_DEMO",
    version: 1,
    batchId: b.batchId,
    credentialId: b.credential.credentialId,
    value: b.credential.value,
  });
}
export function validateCode(s, user, id, code, c) {
  online(c);
  const a = authorize(s, user, id);
  if (
    !["AT_PICKUP", "CODE_VALIDATED", "MANIFEST_INSPECTED"].includes(
      a.currentStatus,
    )
  )
    throw Error("Confirm arrival before scanning this pickup.");
  const payload = resolveCode(s, a, code);
  // Reuse every shared credential rule without consuming the credential or accepting goods.
  Smart.verifyHandoff(
    s,
    actor(user),
    payload,
    a.batch.collectionItems.map((i) => ({
      itemId: i.itemId,
      acceptedQuantity: i.expectedQuantity,
      condition: "Good",
    })),
    c,
  );
  const n = structuredClone(s),
    b = n.pickupBatches.find((b) => b.batchId === id);
  b.courierStage = "CODE_VALIDATED";
  b.validatedCode = payload;
  return n;
}
export function inspectGoods(s, user, id, items, c) {
  online(c);
  const a = authorize(s, user, id);
  if (!["CODE_VALIDATED", "MANIFEST_INSPECTED"].includes(a.currentStatus))
    throw Error("Verify the pickup code first.");
  Smart.verifyHandoff(s, actor(user), a.batch.validatedCode, items, c);
  const n = structuredClone(s),
    b = n.pickupBatches.find((b) => b.batchId === id);
  b.inspectedItems = items;
  b.courierStage = "MANIFEST_INSPECTED";
  return n;
}
export function acceptGoods(s, user, id, c) {
  online(c);
  const a = authorize(s, user, id);
  if (["COURIER_ACCEPTED", "HANDOVER_COMPLETED"].includes(a.currentStatus))
    return s;
  if (a.currentStatus !== "MANIFEST_INSPECTED")
    throw Error("Check physical goods before confirming receipt.");
  return Smart.verifyHandoff(
    s,
    actor(user),
    a.batch.validatedCode,
    a.batch.inspectedItems,
    c,
  );
}
export function withdrawConfirmation(s, user, id, c) {
  online(c);
  const a = authorize(s, user, id);
  if (!a.batch)
    throw Error("Only an unfinalized retailer handoff can be retried.");
  return Smart.withdrawHandoffConfirmation(s, actor(user), id, c);
}
export function reportCourierIssue(s, user, id, reason, c) {
  const a = authorize(s, user, id);
  if (!reason?.trim() || reason.trim().length < 5)
    throw Error("Describe the problem in at least five characters.");
  const n = structuredClone(s);
  n.exceptions.push({
    exceptionId: crypto.randomUUID(),
    type: "COURIER_ISSUE",
    batchId: a.pickupBatchId,
    assignmentId: id,
    courierId: user.id,
    organizationId: a.organizationId,
    reason: reason.trim(),
    status: "OPEN",
    at: c?.now ?? Date.now(),
  });
  return n;
}
export function setDuty(s, user, value) {
  profileFor(user);
  if (
    !value &&
    assignmentsFor(s, user).some((a) =>
      [
        "AT_PICKUP",
        "CODE_VALIDATED",
        "MANIFEST_INSPECTED",
        "COURIER_ACCEPTED",
        "IN_TRANSIT",
        "RECEIVER_PENDING",
      ].includes(a.currentStatus),
    )
  )
    throw Error(
      "Active goods or handover in progress. Complete the handover or ask Operations to reassign it before going off duty.",
    );
  return {
    ...s,
    courierAvailability: { ...s.courierAvailability, [user.id]: value },
  };
}
function retailerAccess(user, order) {
  if (
    user?.role !== "retailer" ||
    !order?.lines.some((l) => l.sellerId === user.sellerId)
  )
    throw Error("You can manage only your own collection.");
}
function dispatchBatch(s, batchId, p, c) {
  const org = (s.deliveryOrganizations || organizations).find(
      (o) => o.organizationId === p.organizationId,
    ),
    b = s.pickupBatches.find((b) => b.batchId === batchId);
  if (
    !b ||
    b.assignedCourierId ||
    b.handoffState !== "PENDING_COLLECTION" ||
    b.status !== "READY"
  )
    return s;
  if (
    org?.operationalStatus !== "ACTIVE" ||
    !org.permittedCapabilities.includes("RETAILER_PICKUP") ||
    !org.supportedServiceAreas.includes(b.pickupLocation.origin)
  )
    throw Error(
      "Demo dispatch is unavailable for this organization or pickup location.",
    );
  const now = c?.now ?? Date.now();
  const n = Smart.assignPickup(
    s,
    { id: "demo-dispatch", role: "admin", demo: true },
    batchId,
    p.id,
    { start: now - 60000, end: now + 86400000 },
    c,
  );
  n.pickupBatches.find((b) => b.batchId === batchId).organizationId =
    p.organizationId;
  n.deliveryOrganizations = n.deliveryOrganizations || organizations;
  return n;
}
/** Local dispatch fixture: retailer readiness does not itself certify any custody. */
export function readyForCourierDemo(state, user, orderId, c) {
  let n = state,
    order = n.orders.find((o) => o.id === orderId);
  retailerAccess(user, order);
  if (!order.smartHandoff) {
    const status = order.fulfillment?.[user.sellerId]?.status;
    if (status === "New") throw Error("Confirm availability first.");
    if (
      !["Available", "Ready for ShopSure collection"].includes(status) ||
      ["Collected", "Delivered", "Cancelled"].includes(order.status)
    )
      throw Error(
        "This order is completed or closed. Create another demo order to repeat the journey.",
      );
    if (order.lines.some((l) => l.sellerId !== user.sellerId))
      throw Error(
        "This older multi-retailer order needs Operations migration before collection.",
      );
    n = Smart.createSmartOrder(
      { ...n, orders: n.orders.filter((o) => o.id !== orderId) },
      { ...order, fulfillmentGroups: undefined },
      c,
    );
    n = Smart.retailerConfirm(n, user, orderId, c);
  }
  n = Smart.retailerReady(n, user, orderId, c);
  for (const b of n.pickupBatches.filter(
    (b) =>
      b.retailerId === user.sellerId &&
      b.collectionItems.some((i) => i.orderId === orderId),
  )) {
    n = dispatchBatch(n, b.batchId, courierProfiles[0], c);
    if (
      b.assignedCourierId &&
      b.handoffState === "PENDING_COLLECTION" &&
      b.credential?.expiresAt < (c?.now ?? Date.now())
    )
      n = renewCourierDemoPickup(n, user, b.batchId, c);
  }
  return n;
}
export function renewCourierDemoPickup(s, user, batchId, c) {
  online(c);
  const b = s.pickupBatches.find((b) => b.batchId === batchId);
  if (user?.role !== "retailer" || !b || user.sellerId !== b.retailerId)
    throw Error("You can manage only your own collection.");
  const p = courierProfiles.find((p) => p.id === b.assignedCourierId);
  if (!p || b.handoffState !== "PENDING_COLLECTION" || b.status !== "READY")
    throw Error("Only an unconfirmed demo pickup can be renewed.");
  authorize(s, p, batchId);
  const now = c?.now ?? Date.now();
  if (b.credential?.expiresAt >= now) return s;
  let n = Smart.assignPickup(
    s,
    { id: "demo-dispatch", role: "admin", demo: true },
    batchId,
    p.id,
    { start: now - 60000, end: now + 86400000 },
    c,
  );
  const renewed = n.pickupBatches.find((b) => b.batchId === batchId);
  renewed.courierStage = "ASSIGNED";
  delete renewed.validatedCode;
  delete renewed.inspectedItems;
  return n;
}
function nextDemoOrder(s, p, c) {
  const now = c?.now ?? Date.now(),
    base = p.id === "deliverer-demo" ? "SS-1028" : "SS-DEMO-CARRIER";
  const pending = s.orders.find(
    (o) =>
      o.courierDemoCourierId === p.id &&
      o.smartHandoff &&
      o.status !== "Cancelled" &&
      o.fulfillmentGroups.some(
        (g) => g.collectionStatus === "PENDING_COLLECTION",
      ),
  );
  if (pending) return { state: s, order: pending };
  let run = s.courierDemoRuns?.[p.id] || 0,
    id;
  do {
    run++;
    id = run === 1 ? base : base + "-R" + String(run).padStart(2, "0");
  } while (s.orders.some((o) => o.id === id));
  let n = structuredClone(s);
  const product = n.catalog.find(
      (p) => p.id === "tailored-blazer" && p.status === "Published",
    ),
    v = product?.variants.find((v) => v.color === "Emerald" && v.size === "M");
  if (!v)
    throw Error(
      "The Emerald M demo product must be published before starting this sample journey.",
    );
  const balance = inventoryVariant(v),
    extra = Math.max(0, 2 - balance.available);
  if (extra) {
    Object.assign(
      v,
      inventoryVariant({ ...balance, onHand: balance.onHand + extra }),
    );
    n.handoffAudit.push({
      eventId: crypto.randomUUID(),
      type: "DEMO_STOCK_ADDED",
      entityId: product.id,
      actorId: "demo-stock-fixture",
      sku: v.sku,
      quantity: extra,
      at: now,
      demo: true,
    });
  }
  n = Smart.createSmartOrder(
    n,
    {
      id,
      customerId: "customer-demo",
      method: "pickup",
      destination: "Kadoma",
      createdAt: now,
      courierDemoCourierId: p.id,
      courierDemoRun: run,
      lines: [
        {
          id: product.id,
          sku: v.sku,
          sellerId: product.sellerId,
          color: v.color,
          size: v.size,
          qty: 2,
          priceCents: product.priceCents,
        },
      ],
    },
    c,
  );
  n.courierDemoRuns = { ...n.courierDemoRuns, [p.id]: run };
  n.courierDemoPrepared = { ...n.courierDemoPrepared, [p.id]: true };
  n = Smart.retailerConfirm(
    n,
    { id: "retailer-demo", role: "retailer", sellerId: product.sellerId },
    id,
    c,
  );
  return { state: n, order: n.orders.find((o) => o.id === id) };
}
export function startRetailerCourierDemo(s, user, c) {
  online(c);
  const product = s.catalog.find((p) => p.id === "tailored-blazer");
  if (user?.role !== "retailer" || user.sellerId !== product?.sellerId)
    throw Error("You can create this sample order only for your own retailer.");
  return nextDemoOrder(s, courierProfiles[0], c).state;
}
export function prepareCourierDemo(s, user, c) {
  online(c);
  const p = profileFor(user);
  if (
    assignmentsFor(s, user).some(
      (a) =>
        a.currentStatus !== "HANDOVER_COMPLETED" &&
        a.currentStatus !== "CANCELLED",
    )
  )
    return s;
  const demo = nextDemoOrder(Smart.initializeSmartHandoff(s), p, c);
  let n = Smart.retailerReady(
    demo.state,
    {
      id: "retailer-demo",
      role: "retailer",
      sellerId: demo.order.lines[0].sellerId,
    },
    demo.order.id,
    c,
  );
  const b = n.pickupBatches.find((b) =>
    b.collectionItems.some((i) => i.orderId === demo.order.id),
  );
  return dispatchBatch(n, b.batchId, p, c);
}
export function createHubTask(s, user, id) {
  const a = authorize(s, user, id);
  if (a.currentStatus !== "HANDOVER_COMPLETED")
    throw Error("Both parties must complete the collection first.");
  if (!a.batch.collectionItems.some((i) => i.acceptedQuantity > 0))
    throw Error(
      "No goods were accepted. Operations must resolve the outstanding collection.",
    );
  const taskId = "HUB-" + id;
  if (s.deliveryAssignments?.some((a) => a.assignmentId === taskId)) return s;
  return {
    ...s,
    deliveryAssignments: [
      ...(s.deliveryAssignments || []),
      {
        assignmentId: taskId,
        organizationId: a.organizationId,
        assignedCourierId: user.id,
        assignmentType: "HUB_DROPOFF",
        reference: "Hub transfer · " + a.reference,
        origin: a.origin,
        destination: a.destination,
        pickupBatchId: id,
        currentStatus: "IN_TRANSIT",
        receiverId: "kadoma-hub-demo",
        eventHistory: [],
      },
    ],
  };
}
export function movementAction(s, user, id, action, c) {
  online(c);
  const a = authorize(s, user, id);
  if (
    action === "ACKNOWLEDGE_DEMO" &&
    a.assignmentType === "PICKUP_CENTRE_DELIVERY" &&
    s.parcels.some((p) => p.parcelId === a.parcelId && p.collectStatus)
  )
    throw Error(
      "Collection Centre staff must inspect and store this parcel in ShopSure Collect. Await their receiving receipt.",
    );
  if (a.assignmentType === "RETAILER_PICKUP")
    throw Error("Use the pickup verification flow.");
  let n = structuredClone(s);
  const t = n.deliveryAssignments.find((t) => t.assignmentId === id),
    now = c?.now ?? Date.now();
  if (a.parcelId && action === "ARRIVE" && c?.sealVerified !== true)
    throw Error(
      "Check the parcel identifier and seal before requesting handover.",
    );
  if (action === "ARRIVE" && t.currentStatus === "IN_TRANSIT")
    t.currentStatus = "RECEIVER_PENDING";
  else if (
    action === "ACKNOWLEDGE_DEMO" &&
    t.currentStatus === "RECEIVER_PENDING"
  ) {
    t.currentStatus = "HANDOVER_COMPLETED";
    const source = n.pickupBatches.find((b) => b.batchId === a.pickupBatchId);
    n.custodyEvents.push({
      handoffEventId: "CE-" + id,
      batchId: a.pickupBatchId,
      assignmentId: id,
      from: { type: "courier", id: user.id },
      to: {
        type:
          a.assignmentType === "CUSTOMER_DELIVERY"
            ? "customer"
            : a.assignmentType === "PICKUP_CENTRE_DELIVERY"
              ? "pickup-centre"
              : "hub",
        id: t.receiverId,
      },
      timestamp: now,
      demo: true,
    });
    n.custodyReceipts.push({
      receiptId: "HR-" + id,
      reference:
        a.assignmentType === "PICKUP_CENTRE_DELIVERY"
          ? "Pickup-centre receipt"
          : a.assignmentType === "CUSTOMER_DELIVERY"
            ? "Delivery receipt"
            : "Hub receipt",
      batchId: a.pickupBatchId,
      assignmentId: id,
      collectionReference: source?.reference,
      collectorId: user.id,
      collectorName: profileFor(user).name,
      organizationId: a.organizationId,
      retailerName: "Courier · " + profileFor(user).name,
      receiverId: t.receiverId,
      origin: a.origin,
      destination: a.destination,
      sealReference: a.sealReference,
      parcelId: a.parcelId,
      acceptedItems:
        source?.collectionItems.filter((i) => i.acceptedQuantity > 0) || [],
      exceptions: [],
      timestamp: now,
      verificationResult: "DEMO_RECEIVER_ACKNOWLEDGED",
    });
  } else if (t.currentStatus === "HANDOVER_COMPLETED") return s;
  else throw Error("Complete the preceding movement step first.");
  t.eventHistory.push({
    type: t.currentStatus,
    at: now,
    actorId: action === "ACKNOWLEDGE_DEMO" ? t.receiverId : user.id,
    demo: true,
  });
  if (action === "ACKNOWLEDGE_DEMO" && a.shipmentId) {
    const ship = n.shipments.find((x) => x.shipmentId === a.shipmentId),
      target =
        a.assignmentType === "PICKUP_CENTRE_DELIVERY"
          ? "READY_FOR_PICKUP"
          : a.assignmentType === "CUSTOMER_DELIVERY"
            ? "DELIVERED"
            : null;
    if (target && ship.status !== target)
      n = Smart.advanceGroupShipment(
        n,
        {
          id: t.receiverId,
          role: "fulfillment",
          shipmentIds: [ship.shipmentId],
        },
        ship.shipmentId,
        target,
        c,
      );
  }
  return n;
}
/** Explicit local fulfillment fixture; no hub employee or external service is impersonated. */
export function prepareNextMovement(s, user, id, c) {
  online(c);
  const a = authorize(s, user, id),
    p = profileFor(user);
  if (
    a.currentStatus !== "HANDOVER_COMPLETED" ||
    a.assignmentType === "RETAILER_PICKUP"
  )
    throw Error(
      "Complete the receiving handover before preparing the next movement.",
    );
  const types = {
    HUB_DROPOFF: "HUB_COLLECTION",
    HUB_COLLECTION: "INTER_HUB_TRANSFER",
    INTER_HUB_TRANSFER: "PICKUP_CENTRE_DELIVERY",
  };
  const sourceOrder = s.orders.find(
    (o) =>
      o.id ===
      s.pickupBatches.find((b) => b.batchId === a.pickupBatchId)
        ?.collectionItems[0]?.orderId,
  );
  const type =
    a.assignmentType === "INTER_HUB_TRANSFER" && sourceOrder?.method === "home"
      ? "CUSTOMER_DELIVERY"
      : types[a.assignmentType];
  if (!type || !p.permissions.includes(type))
    throw Error("No further movement is authorized for this courier.");
  const taskId = type + "-" + a.pickupBatchId;
  if (s.deliveryAssignments.some((t) => t.assignmentId === taskId)) return s;
  let n = structuredClone(s);
  const b = n.pickupBatches.find((b) => b.batchId === a.pickupBatchId);
  if (b.status === "PARTIALLY_COLLECTED")
    throw Error(
      "Operations must resolve missing goods before packaging and dispatch.",
    );
  let ship = n.shipments.find(
    (ship) => ship.groupId === b.collectionItems[0].groupId,
  );
  const fulfill = {
    id: "authorized-hub-demo",
    role: "fulfillment",
    shipmentIds: [ship.shipmentId],
  };
  if (type === "CUSTOMER_DELIVERY")
    n = Smart.advanceGroupShipment(
      n,
      fulfill,
      ship.shipmentId,
      "OUT_FOR_DELIVERY",
      c,
    );
  if (type === "HUB_COLLECTION") {
    for (const target of ["PROCESSING", "PACKAGED", "DISPATCHED", "IN_TRANSIT"])
      n = Smart.advanceGroupShipment(n, fulfill, ship.shipmentId, target, c);
    ship = n.shipments.find((x) => x.shipmentId === ship.shipmentId);
  }
  const parcel = n.parcels.find((pa) => pa.shipmentId === ship.shipmentId);
  if (!parcel)
    throw Error("Packaging must be recorded before moving sealed parcels.");
  const movementOrder = n.orders.find((o) => o.id === ship.orderId);
  const destinationCentre = movementOrder?.centreId || "gweru";
  const destinationTown =
    destinationCentre[0].toUpperCase() + destinationCentre.slice(1);
  n.deliveryAssignments.push({
    assignmentId: taskId,
    organizationId: a.organizationId,
    assignedCourierId: user.id,
    assignmentType: type,
    reference:
      type === "CUSTOMER_DELIVERY"
        ? "Customer delivery"
        : type === "HUB_COLLECTION"
          ? "Packaged hub collection"
          : type === "INTER_HUB_TRANSFER"
            ? "Kwekwe hub transfer"
            : `${destinationTown} pickup-centre delivery`,
    pickupBatchId: a.pickupBatchId,
    shipmentId: ship.shipmentId,
    centreId: type === "PICKUP_CENTRE_DELIVERY" ? destinationCentre : undefined,
    parcelId: parcel.parcelId,
    sealReference: "DEMO-SEAL-" + parcel.parcelId,
    packageCount: 1,
    origin: type === "HUB_COLLECTION" ? a.destination : "Kwekwe Demo Hub",
    destination:
      type === "CUSTOMER_DELIVERY"
        ? `${movementOrder?.town || destinationTown} · ${movementOrder?.address || "Customer address"}`
        : type === "PICKUP_CENTRE_DELIVERY"
          ? `${destinationTown} Collection Centre`
          : "Kwekwe Demo Hub",
    receiverId:
      type === "CUSTOMER_DELIVERY"
        ? movementOrder.customerId
        : type === "PICKUP_CENTRE_DELIVERY"
          ? `${destinationCentre}-centre-demo`
          : "kwekwe-hub-demo",
    currentStatus: "IN_TRANSIT",
    eventHistory: [
      {
        type: "DEMO_ASSIGNED",
        actorId: "demo-dispatch",
        at: c?.now ?? Date.now(),
        demo: true,
      },
    ],
  });
  return syncCollectIncoming(n, c);
}
