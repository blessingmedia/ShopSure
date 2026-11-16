// Existing real clocks enforce credential/parcel deadlines; canonical grant checks preserve assigned-centre custody.
import {requirePlatformAccess} from './platformAccess.js';
import {
  collectorPin,
  upgradeCollectAuthorization,
} from "./collectCredentials.js";
import { collectError } from "./collectErrors.js";
import {
  initializeCollectStorage,
  storageAvailability,
  placeInStorage,
  removeFromStorage,
  configureStorage,
} from "./collectStorage.js";
// Demo-only domain adapter over canonical SmartHandoff records. No client-side
// identity, credential or storage check is a production security boundary.
export const collectStaff = [
  {
    id: "collect-kadoma-demo",
    role: "pickup",
    name: "Collect Operator",
    staffReference: "KC-014",
    centreId: "kadoma",
    invitationStatus: "ACCEPTED",
    accountStatus: "ACTIVE",
  },
  {
    id: "pickup-demo",
    role: "pickup",
    name: "Gweru Collection Team",
    staffReference: "GC-001",
    centreId: "gweru",
    invitationStatus: "ACCEPTED",
    accountStatus: "ACTIVE",
  },
];
export const centreName = (id) =>
  `${id === "kadoma" ? "Kadoma" : "Gweru"} Collection Centre`;
export const issueReasons = [
  "Collector identity cannot be verified",
  "Invalid or expired collection code",
  "Damaged parcel",
  "Broken or missing seal",
  "Wrong or missing parcel",
  "Count mismatch",
  "Unauthorized collector",
  "Other issue",
];
const time = (c) => c?.now ?? Date.now();
function staff(user) {
  const p = collectStaff.find(
    (p) => p.id === user?.id && p.centreId === user?.centreId,
  );
  if (
    user?.role !== "pickup" ||
    !p ||
    p.accountStatus !== "ACTIVE" ||
    p.invitationStatus !== "ACCEPTED"
  )
    throw Error("Invited, assigned collection staff required.");
  return p;
}
function active(s, user, c) {
  requirePlatformAccess(s,user);
  staff(user);
  if (
    c?.online === false ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  )
    throw collectError(
      "OFFLINE",
      "Offline. Reconnect to validate and save custody changes. Your draft is retained.",
    );
  const centre = s.collectionCentres?.find((c) => c.centreId === user.centreId);
  if (centre && centre.operationalStatus !== "ACTIVE")
    throw collectError(
      "CENTRE_UNAVAILABLE",
      "Collection Centre is unavailable. Contact management before handling parcels.",
    );
  if (s.collectShifts?.[user.id] === false)
    throw collectError("OFF_DUTY", "Begin your shift before handling parcels.");
}
export function localParcels(s, user) {
  requirePlatformAccess(s,user);
  staff(user);
  return (s.parcels || []).filter((p) => p.centreId === user.centreId);
}
function parcel(s, user, id) {
  staff(user);
  const p = s.parcels.find(
    (p) => p.parcelId === id && p.centreId === user.centreId,
  );
  if (!p)
    throw collectError(
      "WRONG_CENTRE",
      "Parcel is not assigned to your Collection Centre.",
    );
  return p;
}
const blocked = (s, p) =>
  s.exceptions.some(
    (e) => e.parcelId === p.parcelId && e.status === "OPEN" && e.blocking,
  );
function unblocked(s, p) {
  if (blocked(s, p))
    throw collectError(
      "BLOCKED_EXCEPTION",
      "Parcel on hold: an open exception requires Operations resolution.",
      { parcelId: p.parcelId },
    );
}
function custody(s, p, user, type, c, extra = {}) {
  const at = time(c),
    reference = `${type === "RELEASED" ? "HO" : type === "RECEIVED" ? "IN" : "EX"}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const e = {
    handoffEventId: reference,
    type,
    parcelId: p.parcelId,
    orderId: p.orderId,
    shipmentId: p.shipmentId,
    centreId: p.centreId,
    actorId: user.id,
    actorName: employeeProfile(s, user).fullName || staff(user).name,
    at,
    timestamp: at,
    demo: true,
    ...extra,
  };
  s.custodyEvents.push(e);
  s.handoffAudit.push({ ...e, eventId: reference, entityId: p.parcelId });
  if (["RELEASED", "RECEIVED"].includes(type))
    s.custodyReceipts.push({
      ...e,
      receiptId: reference,
      reference,
      shelf: p.shelf,
      packageCount: p.packageCount || 1,
      packageIndex: p.packageIndex || 1,
      packageTotal: p.packageTotal || 1,
      from: type === "RELEASED" ? "CENTRE" : "COURIER",
      to: type === "RELEASED" ? "AUTHORIZED_COLLECTOR" : "CENTRE",
      verificationResult: "DEMO_VERIFIED",
      seeded: false,
    });
  return reference;
}
function synchronize(s, p, c) {
  const ship = s.shipments.find((x) => x.shipmentId === p.shipmentId);
  const siblings = s.parcels.filter((x) => x.shipmentId === p.shipmentId);
  if (ship) {
    ship.status = siblings.every((x) => x.collectStatus === "COLLECTED")
      ? "COLLECTED"
      : siblings.every((x) => ["READY", "COLLECTED"].includes(x.collectStatus))
        ? "READY_FOR_PICKUP"
        : "IN_TRANSIT";
    ship.events ||= [];
    ship.events.push({ status: ship.status, at: time(c) });
  }
  const order = s.orders.find((o) => o.id === p.orderId);
  if (order) {
    const all = s.shipments.filter((x) => x.orderId === order.id);
    order.status = all.every((x) => x.status === "COLLECTED")
      ? "Collected"
      : all.every((x) => ["READY_FOR_PICKUP", "COLLECTED"].includes(x.status))
        ? "Ready for Pickup"
        : "In Transit";
    order.events ||= [];
    if (order.events.at(-1)?.status !== order.status)
      order.events.push({ status: order.status, at: time(c) });
  }
}
function credential(p, now, holderId) {
  return {
    value: `COLLECT-${p.parcelId.replace("PKG-", "")}`,
    parcelId: p.parcelId,
    orderId: p.orderId,
    centreId: p.centreId,
    holderId,
    holderAnswer: collectorPin(p.parcelId),
    authorizationVersion: 2,
    expiresAt: now + 7 * 86400000,
    redeemedAt: null,
    purpose: "CUSTOMER_COLLECTION",
  };
}
/** Imports expected deliveries without inventing a second parcel dataset. */
export function syncCollectIncoming(state, c) {
  let s = state;
  for (const a of state.deliveryAssignments || []) {
    if (
      a.assignmentType !== "PICKUP_CENTRE_DELIVERY" ||
      !["IN_TRANSIT", "RECEIVER_PENDING"].includes(a.currentStatus) ||
      !a.parcelId ||
      !a.shipmentId
    )
      continue;
    const p = s.parcels.find((p) => p.parcelId === a.parcelId);
    if (!p || p.collectStatus) continue;
    if (s === state) {
      s = structuredClone(state);
      s.collectShifts ||= {};
      s.collectVerifications ||= {};
      s.collectReceiving ||= {};
      s.collectPreferences ||= {};
    }
    const target = s.parcels.find((p) => p.parcelId === a.parcelId);
    const order = s.orders.find(
      (o) =>
        o.id ===
        s.shipments.find((x) => x.shipmentId === a.shipmentId)?.orderId,
    );
    const id =
      a.centreId ||
      order?.centreId ||
      (/gweru/i.test(a.receiverId)
        ? "gweru"
        : /kadoma/i.test(a.receiverId)
          ? "kadoma"
          : null);
    if (!id) continue;
    Object.assign(target, {
      centreId: id,
      orderId: order?.id,
      collectStatus: "INCOMING",
      custody: "COURIER",
      assignmentId: a.assignmentId,
      packageCount: a.packageCount || 1,
      packageIndex: 1,
      packageTotal: s.parcels.filter((p) => p.shipmentId === a.shipmentId)
        .length,
      incomingCode: `INCOMING-${a.parcelId}`,
      expectedCourierId: a.assignedCourierId,
      expectedSeal: a.sealReference,
    });
  }
  return s;
}
export function prepareCollectDemo(state, user, c) {
  staff(user);
  if (state.collectVersion === 1)
    return upgradeCollectAuthorization(
      initializeCollectStorage(syncCollectIncoming(state, c), time(c)),
    );
  const s = structuredClone(state),
    now = time(c);
  s.collectVersion = 1;
  s.collectShifts ||= {};
  s.collectVerifications ||= {};
  s.collectReceiving ||= {};
  s.collectPreferences ||= {};
  s.deliveryAssignments ||= [];
  // Explicit upstream fixtures: canonical orders â†’ shipments â†’ parcels â†’ courier assignments.
  const rows = [
    [1028, "A", "B-04"],
    [1032, "A", "A-02"],
    [1035, "A", "B-06"],
    [1038, "A", "A-04"],
    [1040, "A", "C-01"],
    [1041, "A", "C-02"],
    [1050, "A", "B-03"],
    [1050, "B", "B-05"],
    [1011, "A", "A-01"],
    [1012, "A", "A-03"],
    [1013, "A", "C-03"],
    [1014, "A", "A-01"],
    [1015, "A", "A-03"],
    [1043, "A", null],
    [1044, "A", null],
  ];
  for (let i = 0; i < rows.length; i++) {
    const [num, suffix, shelf] = rows[i],
      orderId = `SS-${num}`,
      shipmentId = `SH-COLLECT-${num}`,
      parcelId = `PKG-${num}-${suffix}`,
      collected = i >= 8 && i < 13,
      incoming = i >= 13;
    if (
      s.parcels.some((p) => p.parcelId === parcelId) ||
      s.orders.some((o) => o.id === orderId && !o.collectFixture)
    )
      continue;
    const total = num === 1050 ? 2 : 1;
    const p = {
      parcelId,
      shipmentId,
      groupId: `FG-COLLECT-${num}`,
      orderId,
      centreId: "kadoma",
      status: incoming
        ? "IN_TRANSIT"
        : collected
          ? "COLLECTED"
          : "READY_FOR_PICKUP",
      collectStatus: incoming ? "INCOMING" : collected ? "COLLECTED" : "READY",
      custody: incoming
        ? "COURIER"
        : collected
          ? "AUTHORIZED_COLLECTOR"
          : "CENTRE",
      shelf,
      packageCount: 1,
      packageIndex: suffix === "B" ? 2 : 1,
      packageTotal: total,
      receivedAt: incoming ? null : now - 3600000,
      releasedAt: collected ? now - 1800000 : null,
      incomingCode: `INCOMING-${num}-${suffix}`,
      expectedCourierId: "deliverer-demo",
      expectedSeal: `SEAL-${num}-${suffix}`,
      assignmentId: `CD-${num}-${suffix}`,
      seeded: true,
    };
    p.collectionCredential = credential(p, now, "customer-demo");
    if (collected) p.collectionCredential.redeemedAt = p.releasedAt;
    // Operations may configure the shared layout before this optional demo is
    // first loaded. Place fixtures through the same capacity/type rules rather
    // than relying on the one-time legacy layout migration.
    if (s.collectStorageVersion === 1 && !incoming && !collected) {
      p.packageType = shelf.startsWith('B-') ? 'MEDIUM' : shelf.startsWith('C-') ? 'OVERSIZED' : 'SMALL';
      const slot = storageAvailability(s, user, p.packageType).find(l => l.displayCode === shelf);
      if (!slot?.available) continue;
      p.storageAssignmentId = placeInStorage(s, p, user, slot.locationId, now, `DEMO-STORAGE-${parcelId}`).assignmentId;
    }
    s.parcels.push(p);
    if (!s.orders.some((o) => o.id === orderId))
      s.orders.push({
        id: orderId,
        customerId: "customer-demo",
        centreId: "kadoma",
        method: "pickup",
        smartHandoff: true,
        studioFixture: true,
        collectFixture: true,
        centreName: centreName("kadoma"),
        town: "Kadoma",
        subtotalCents: 0,
        totalCents: 0,
        quote: { groups: [], cents: 0 },
        status: incoming
          ? "In Transit"
          : collected
            ? "Collected"
            : "Ready for Pickup",
        lines: [],
        fulfillmentGroups: [
          {
            groupId: p.groupId,
            shipmentId,
            orderLineIds: [],
            acceptedQuantities: {},
            events: [],
            collectionStatus: "COLLECTED",
            availabilityStatus: "CONFIRMED",
          },
        ],
        events: [
          {
            status: incoming
              ? "In Transit"
              : collected
                ? "Collected"
                : "Ready for Pickup",
            at: now - 3600000,
          },
        ],
        createdAt: now - 7200000,
      });
    let ship = s.shipments.find((x) => x.shipmentId === shipmentId);
    if (!ship) {
      ship = {
        shipmentId,
        orderId,
        groupId: p.groupId,
        parcelIds: [],
        status: p.status,
        events: [],
      };
      s.shipments.push(ship);
    }
    ship.parcelIds.push(parcelId);
    s.deliveryAssignments.push({
      assignmentId: p.assignmentId,
      organizationId: "shopsure",
      assignedCourierId: p.expectedCourierId,
      assignmentType: "PICKUP_CENTRE_DELIVERY",
      reference: orderId,
      parcelId,
      shipmentId,
      centreId: "kadoma",
      receiverId: "kadoma-centre-demo",
      destination: centreName("kadoma"),
      origin: "Harare Dispatch",
      sealReference: p.expectedSeal,
      packageCount: 1,
      currentStatus: incoming ? "RECEIVER_PENDING" : "HANDOVER_COMPLETED",
      eventHistory: [],
      demo: true,
    });
    if (!incoming) {
      const ref = custody(
        s,
        p,
        user,
        collected ? "RELEASED" : "RECEIVED",
        { now: collected ? p.releasedAt : p.receivedAt },
        { seeded: true },
      );
      s.custodyReceipts.at(-1).seeded = true;
      if (collected) p.releaseReceiptId = ref;
      else p.inwardReceiptId = ref;
    }
  }
  s.collectTestCredentials = [
    {
      value: "COLLECT-FOREIGN-A",
      purpose: "CUSTOMER_COLLECTION",
      expiresAt: now + 86400000,
      centreId: "gweru",
    },
    {
      value: "COLLECT-EXPIRED",
      purpose: "CUSTOMER_COLLECTION",
      expiresAt: now - 1,
      centreId: "kadoma",
    },
  ];
  return upgradeCollectAuthorization(
    initializeCollectStorage(syncCollectIncoming(s, c), time(c)),
  );
}
export function identifyIncoming(state, user, code, c) {
  active(state, user, c);
  const source = syncCollectIncoming(state, c);
  const p = localParcels(source, user).find(
    (p) =>
      p.incomingCode === String(code).trim() ||
      p.parcelId === String(code).trim(),
  );
  if (
    !p &&
    source.parcels.some(
      (p) =>
        (p.incomingCode === String(code).trim() ||
          p.parcelId === String(code).trim()) &&
        p.centreId !== user.centreId,
    )
  )
    throw collectError(
      "WRONG_CENTRE",
      "Wrong Collection Centre. This parcel belongs to another centre.",
    );
  if (!p)
    throw collectError(
      "RECEIVING_INVALID",
      "Invalid incoming credential or parcel not on your expected manifest.",
    );
  unblocked(source, p);
  if (p.collectStatus !== "INCOMING")
    throw Error("This parcel has already been received.");
  const a = source.deliveryAssignments.find(
    (a) => a.assignmentId === p.assignmentId,
  );
  if (
    !a ||
    a.currentStatus !== "RECEIVER_PENDING" ||
    a.assignedCourierId !== p.expectedCourierId ||
    a.parcelId !== p.parcelId ||
    a.shipmentId !== p.shipmentId ||
    a.packageCount !== p.packageCount ||
    (a.centreId && a.centreId !== user.centreId) ||
    !source.orders.some(
      (o) => o.id === p.orderId && o.customerId && o.method === "pickup",
    ) ||
    a.sealReference !== p.expectedSeal
  )
    throw collectError(
      "RECEIVING_INVALID",
      "Authorized courier arrival and matching manifest are required.",
    );
  if (
    source.collectReceiving[user.id] &&
    source.collectReceiving[user.id].parcelId !== p.parcelId
  )
    throw collectError(
      "RECEIVING_UNRESOLVED",
      "Unresolved receiving work must be completed first.",
    );
  const s = structuredClone(source);
  s.collectReceiving[user.id] = {
    parcelId: p.parcelId,
    at: time(c),
    stage: "INSPECT",
  };
  return s;
}
export function shelfAvailability(s, user, type) {
  staff(user);
  return storageAvailability(s, user, type);
}
export const configureCollectStorage = configureStorage;
export function relocateCollectParcel(state, user, id, input, c) {
  active(state, user, c);
  const prepared = initializeCollectStorage(state, time(c));
  const p = parcel(prepared, user, id);
  if (p.custody !== "CENTRE" || p.collectStatus === "COLLECTED")
    throw Error("Only parcels still in centre custody can be relocated.");
  if (!input.operationId || !input.physicallyMoved)
    throw Error("Confirm the physical move before recording a relocation.");
  const prior = prepared.parcelStorageAssignments.find(
    (a) => a.operationId === input.operationId,
  );
  if (prior) {
    if (prior.parcelId !== id || prior.storageLocationId !== input.locationId)
      throw Error("Relocation operation conflicts with an existing record.");
    return state;
  }
  const s = structuredClone(prepared),
    target = parcel(s, user, id),
    from = target.shelf;
  removeFromStorage(s, target, user, time(c), "RELOCATED");
  placeInStorage(s, target, user, input.locationId, time(c), input.operationId);
  custody(s, target, user, "STORAGE_RELOCATED", c, {
    fromShelf: from,
    toShelf: target.shelf,
    operationId: input.operationId,
  });
  for (const [actor, validation] of Object.entries(
    s.collectVerifications || {},
  ))
    if (validation.parcelId === id) delete s.collectVerifications[actor];
  return s;
}
export function receiveAndStore(state, user, id, input, c) {
  c = { ...c, now: time(c) };
  active(state, user, c);
  const prepared = initializeCollectStorage(state, time(c));
  const p = parcel(prepared, user, id);
  unblocked(prepared, p);
  if (p.inwardReceiptId) return state;
  if (
    p.collectStatus !== "INCOMING" ||
    state.collectReceiving[user.id]?.parcelId !== id
  )
    throw Error("Identify an expected parcel before receiving.");
  identifyIncoming(state, user, p.incomingCode, c);
  if (
    !input.parcel ||
    !input.seal ||
    !input.undamaged ||
    !input.courier ||
    Number(input.count) !== p.packageCount ||
    !input.stored
  )
    throw collectError(
      "RECEIVING_CHECKS",
      "Complete the inspection checks and physical storage confirmation.",
    );
  const s = structuredClone(prepared),
    target = parcel(s, user, id);
  target.packageType = input.packageType || p.packageType;
  placeInStorage(
    s,
    target,
    user,
    input.shelf,
    time(c),
    input.operationId || `RECEIVE-${id}`,
  );
  Object.assign(target, {
    collectStatus: "READY",
    status: "READY_FOR_PICKUP",
    custody: "CENTRE",
    shelf: target.shelf,
    receivedAt: time(c),
    seeded: false,
    inspection: { ...input, notes: String(input.notes || "").slice(0, 1000) },
    collectionCredential: credential(
      target,
      time(c),
      s.orders.find((o) => o.id === target.orderId)?.customerId,
    ),
  });
  const assignment = s.deliveryAssignments.find(
    (a) => a.assignmentId === target.assignmentId,
  );
  target.inwardReceiptId = custody(s, target, user, "RECEIVED", c, {
    operationId: input.operationId || `RECEIVE-${id}`,
    assignmentId: target.assignmentId,
    collectorId: target.expectedCourierId,
    collectorName:
      target.expectedCourierId === "deliverer-demo"
        ? "Tawanda Moyo"
        : "Assigned courier",
    collectionReference: target.orderId,
    retailerName: "ShopSure Dispatch",
    origin: assignment.origin,
    destination: assignment.destination,
    receiverId: user.id,
    sealReference: target.expectedSeal,
    organizationId: assignment.organizationId,
    acceptedItems: [],
    exceptions: [],
    from: { type: "courier", id: target.expectedCourierId },
    to: { type: "pickup-centre", id: target.centreId },
  });
  const a = s.deliveryAssignments.find(
    (a) => a.assignmentId === target.assignmentId,
  );
  a.currentStatus = "HANDOVER_COMPLETED";
  a.receiptId = target.inwardReceiptId;
  a.eventHistory.push({
    type: "CENTRE_RECEIVED_AND_STORED",
    actorId: user.id,
    at: time(c),
    demo: true,
  });
  delete s.collectReceiving[user.id];
  synchronize(s, target, c);
  s.notifications ||= [];
  const order = s.orders.find((o) => o.id === target.orderId);
  s.notifications.push({
    id: `READY-${id}`,
    type: "COLLECTION_READY",
    customerId: order.customerId,
    parcelId: id,
    orderId: target.orderId,
    title: "Your parcel is ready for collection",
    body: `${id} is ready at ${centreName(target.centreId)}. Bring your collection code and collector PIN.`,
    at: time(c),
    read: false,
    demo: true,
  });
  return s;
}
export function verifyCollection(state, user, code, expectedId, c) {
  active(state, user, c);
  const value = String(code).trim();
  const p = state.parcels.find((p) => p.collectionCredential?.value === value);
  const token =
    p?.collectionCredential ||
    state.collectTestCredentials?.find((x) => x.value === value);
  if (!token || token.purpose !== "CUSTOMER_COLLECTION") {
    const incoming = state.parcels.some(
      (p) => p.incomingCode === value || p.parcelId === value,
    );
    throw collectError(
      incoming ? "WRONG_CODE_TYPE" : "INVALID_CODE",
      "Invalid customer collection code. Incoming credentials cannot authorize release.",
    );
  }
  if (token.centreId !== user.centreId)
    throw collectError(
      "WRONG_CENTRE",
      "Wrong Collection Centre. This code belongs to another centre.",
    );
  if (token.redeemedAt || p?.collectStatus === "COLLECTED")
    throw collectError(
      "ALREADY_COLLECTED",
      "This collection code has already been used.",
      { parcelId: p?.parcelId, receiptId: p?.releaseReceiptId },
    );
  if (token.expiresAt <= time(c))
    throw collectError(
      "EXPIRED_CODE",
      "Collection code expired. Ask ShopSure Operations for assistance.",
    );
  if (
    !p ||
    token.parcelId !== p.parcelId ||
    token.orderId !== p.orderId ||
    token.holderId !==
      state.orders.find((o) => o.id === p.orderId)?.customerId ||
    (expectedId && p.parcelId !== expectedId)
  )
    throw collectError(
      "WRONG_PARCEL",
      "Code does not match the selected parcel.",
    );
  if (token.authorizationVersion !== 2)
    throw collectError(
      "AUTHORIZATION_REFRESH",
      "Collection authorization must be refreshed before verification.",
    );
  unblocked(state, p);
  if (p.collectStatus !== "READY" || p.custody !== "CENTRE" || !p.shelf)
    throw collectError("NOT_READY", "Parcel is not ready for collection.");
  const s = structuredClone(state);
  s.collectVerifications[user.id] = {
    parcelId: p.parcelId,
    value,
    at: time(c),
    expiresAt: Math.min(time(c) + 600000, token.expiresAt),
  };
  return s;
}
export function releaseParcel(state, user, id, checks, c) {
  c = { ...c, now: time(c) };
  active(state, user, c);
  const p = parcel(state, user, id);
  unblocked(state, p);
  if (p.releaseReceiptId) return state; // idempotent retry of a persisted release
  const v = state.collectVerifications?.[user.id];
  if (!v || v.parcelId !== id || v.expiresAt <= time(c))
    throw collectError(
      "VALIDATION_EXPIRED",
      "Validation context missing or expired. Scan the collection code again.",
    );
  verifyCollection(state, user, v.value, id, c);
  if (!checks.parcel || !checks.condition || !checks.recipient)
    throw collectError(
      "RELEASE_CHECKS",
      "Complete all release safety checks before confirming physical handover.",
    );
  if (
    String(checks.holderAnswer).trim() !== p.collectionCredential.holderAnswer
  )
    throw collectError(
      "HOLDER_AUTHORIZATION",
      "Holder authorization failed. Check the collector PIN.",
    );
  const s = structuredClone(initializeCollectStorage(state, time(c))),
    target = parcel(s, user, id);
  removeFromStorage(s, target, user, time(c), "RELEASED");
  target.collectStatus = "COLLECTED";
  target.status = "COLLECTED";
  target.custody = "AUTHORIZED_COLLECTOR";
  target.releasedAt = time(c);
  target.collectionCredential.redeemedAt = time(c);
  target.releaseReceiptId = custody(s, target, user, "RELEASED", c, {
    operationId: checks.operationId || `RELEASE-${id}`,
    holderId: target.collectionCredential.holderId,
    authorizationMethod: "DEMO_SEPARATE_PIN_AND_STAFF_CHECKS",
  });
  delete s.collectVerifications[user.id];
  synchronize(s, target, c);
  return s;
}
export function reportCollectIssue(state, user, id, input, c) {
  active(state, user, c);
  const p = parcel(state, user, id);
  if (p.collectStatus === "COLLECTED")
    throw Error("A completed release cannot be put back into centre custody.");
  if (
    !issueReasons.includes(input.reason) ||
    String(input.notes || "").length > 1000
  )
    throw Error("Choose an issue reason and use no more than 1000 characters.");
  if (blocked(state, p)) return state;
  const s = structuredClone(state),
    target = parcel(s, user, id);
  const reference = custody(s, target, user, "EXCEPTION", c);
  s.exceptions.push({
    exceptionId: reference,
    reference,
    parcelId: id,
    orderId: p.orderId,
    centreId: p.centreId,
    status: "OPEN",
    blocking: true,
    reason: input.reason,
    notes: String(input.notes || ""),
    evidence: input.evidence || [],
    reportedBy: user.id,
    at: time(c),
    demo: true,
    operationsStatus: "PENDING_REVIEW",
  });
  target.collectStatus = "EXCEPTION";
  for (const [key, v] of Object.entries(s.collectVerifications))
    if (v.parcelId === id) delete s.collectVerifications[key];
  if (s.collectReceiving[user.id]?.parcelId === id)
    delete s.collectReceiving[user.id];
  return s;
}
export function clearCollectValidation(state, user) {
  staff(user);
  const s = structuredClone(state);
  delete s.collectVerifications[user.id];
  return s;
}
export function setCollectShift(state, user, on, c) {
  staff(user);
  if (c?.online === false) throw Error("Reconnect to update your shift.");
  const v = state.collectVerifications[user.id];
  if (!on && (state.collectReceiving[user.id] || (v && v.expiresAt > time(c))))
    throw collectError(
      "SHIFT_UNRESOLVED",
      "Unresolved work: complete receiving or cancel the active verification before ending your shift. Saved receiving drafts can be resumed or escalated to Operations.",
    );
  const s = structuredClone(state);
  s.collectShifts[user.id] = Boolean(on);
  return s;
}
export function saveCollectPreferences(state, user, input) {
  staff(user);
  const s = structuredClone(state);
  s.collectPreferences[user.id] = {
    notifications: input.notifications !== false,
    camera: input.camera === "user" ? "user" : "environment",
  };
  return s;
}

/** Personal details belong to the authenticated employee, never to the centre. */
export function employeeProfile(state, user) {
  const assignment = staff(user),
    profile = state.collectEmployeeProfiles?.[user.id] || {};
  return {
    ...assignment,
    fullName: profile.fullName || "",
    email: profile.email || "",
    phone: profile.phone || "",
    avatarUrl: profile.avatarUrl || "",
    updatedAt: profile.updatedAt || null,
  };
}
export function saveCollectEmployeeProfile(state, user, input, c) {
  staff(user);
  if (
    c?.online === false ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  )
    throw collectError("OFFLINE", "Reconnect before saving your profile.");
  if (
    Object.keys(input).some(
      (key) => !["fullName", "email", "phone", "avatarUrl"].includes(key),
    )
  )
    throw Error(
      "Only personal profile fields can be edited. Your assignment is managed by your supervisor.",
    );
  const fullName = String(input.fullName || "").trim(),
    email = String(input.email || "").trim(),
    phone = String(input.phone || "").trim(),
    avatarUrl = String(input.avatarUrl || "");
  if (fullName.length < 2 || fullName.length > 80)
    throw collectError(
      "PROFILE_NAME",
      "Enter your full name, between 2 and 80 characters.",
    );
  if (
    email &&
    (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  )
    throw collectError("PROFILE_EMAIL", "Enter a valid email address.");
  if (
    phone &&
    (!/^[+()\d\s-]+$/.test(phone) ||
      phone.replace(/\D/g, "").length < 7 ||
      phone.replace(/\D/g, "").length > 15 ||
      phone.length > 30)
  )
    throw collectError("PROFILE_PHONE", "Enter a valid phone number.");
  if (
    avatarUrl &&
    (avatarUrl.length > 1500000 ||
      !/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(avatarUrl))
  )
    throw collectError(
      "PROFILE_PHOTO",
      "Choose a JPEG, PNG or WebP profile photo.",
    );
  const s = structuredClone(state);
  s.collectEmployeeProfiles ||= {};
  s.collectEmployeeProfiles[user.id] = {
    fullName,
    email,
    phone,
    avatarUrl,
    updatedAt: time(c),
  };
  s.handoffAudit.push({
    eventId: `PROFILE-${crypto.randomUUID()}`,
    type: "EMPLOYEE_PROFILE_UPDATED",
    actorId: user.id,
    entityId: user.id,
    at: time(c),
  });
  return s;
}
/** Staff inbox is derived from canonical centre records, not customer messages. */
export function collectNotifications(state, user) {
  staff(user);
  const reads = state.collectNotificationReads?.[user.id] || {},
    items = [];
  for (const p of localParcels(state, user))
    if (p.collectStatus === "INCOMING") {
      const a = state.deliveryAssignments.find(
        (a) => a.assignmentId === p.assignmentId,
      );
      items.push({
        id: `INCOMING:${p.parcelId}`,
        kind: "INCOMING",
        title: "Incoming parcel",
        body: `${p.parcelId} is expected at your centre.`,
        parcelId: p.parcelId,
        at: a?.updatedAt || a?.createdAt || null,
        route: { tab: "Parcels", screen: "detail", parcelId: p.parcelId },
      });
    }
  for (const e of state.exceptions || [])
    if (e.centreId === user.centreId && e.status === "OPEN")
      items.push({
        id: `EXCEPTION:${e.exceptionId || e.reference}`,
        kind: "EXCEPTION",
        title: "Parcel needs attention",
        body: `${e.parcelId}: ${e.reason}`,
        parcelId: e.parcelId,
        at: e.at,
        route: { tab: "Parcels", screen: "exception", parcelId: e.parcelId },
      });
  const labels = {
    RECEIVED: "Parcel received",
    RELEASED: "Parcel collected",
    STORAGE_RELOCATED: "Storage location changed",
  };
  for (const e of state.custodyEvents || [])
    if (e.centreId === user.centreId && !e.seeded && labels[e.type])
      items.push({
        id: `ACTIVITY:${e.handoffEventId}`,
        kind: e.type,
        title: labels[e.type],
        body: e.parcelId,
        parcelId: e.parcelId,
        at: e.at,
        route: { tab: "Parcels", screen: "detail", parcelId: e.parcelId },
      });
  return items
    .map((n) => ({ ...n, read: !!reads[n.id] }))
    .sort(
      (a, b) =>
        Number(a.read) - Number(b.read) ||
        (b.at || 0) - (a.at || 0) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 40);
}
export function markCollectNotificationsRead(state, user, ids, c) {
  staff(user);
  if (
    c?.online === false ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  )
    throw collectError(
      "OFFLINE",
      "Reconnect before marking notifications read.",
    );
  const allowed = new Set(collectNotifications(state, user).map((n) => n.id));
  if (
    !Array.isArray(ids) ||
    ids.length > 40 ||
    ids.some((id) => !allowed.has(id))
  )
    throw Error("Choose notifications assigned to your centre.");
  const s = structuredClone(state);
  s.collectNotificationReads ||= {};
  s.collectNotificationReads[user.id] ||= {};
  for (const id of ids) s.collectNotificationReads[user.id][id] = time(c);
  return s;
}
