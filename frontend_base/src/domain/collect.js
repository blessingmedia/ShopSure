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
export const shelfConfig = [
  "A-01",
  "A-02",
  "A-03",
  "B-03",
  "B-04",
  "B-05",
  "B-06",
  "A-04",
  "C-01",
  "C-02",
  "C-03",
].map((id) => ({ id, capacity: 1 }));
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
  staff(user);
  if (
    c?.online === false ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  )
    throw Error(
      "Offline. Reconnect to validate and save custody changes. Your draft is retained.",
    );
  if (s.collectShifts?.[user.id] === false)
    throw Error("Begin your shift before handling parcels.");
}
export function localParcels(s, user) {
  staff(user);
  return (s.parcels || []).filter((p) => p.centreId === user.centreId);
}
function parcel(s, user, id) {
  staff(user);
  const p = s.parcels.find(
    (p) => p.parcelId === id && p.centreId === user.centreId,
  );
  if (!p) throw Error("Parcel is not assigned to your Collection Centre.");
  return p;
}
const blocked = (s, p) =>
  s.exceptions.some(
    (e) => e.parcelId === p.parcelId && e.status === "OPEN" && e.blocking,
  );
function unblocked(s, p) {
  if (blocked(s, p))
    throw Error(
      "Parcel on hold: an open exception requires Operations resolution.",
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
    actorName: staff(user).name,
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
    holderAnswer: p.orderId.replace(/\D/g, "").slice(-4),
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
  if (state.collectVersion === 1) return syncCollectIncoming(state, c);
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
  return syncCollectIncoming(s, c);
}
export function identifyIncoming(state, user, code, c) {
  active(state, user, c);
  const source = syncCollectIncoming(state, c);
  const p = localParcels(source, user).find(
    (p) =>
      p.incomingCode === String(code).trim() ||
      p.parcelId === String(code).trim(),
  );
  if (!p)
    throw Error(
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
    throw Error(
      "Authorized courier arrival and matching manifest are required.",
    );
  const s = structuredClone(source);
  s.collectReceiving[user.id] = {
    parcelId: p.parcelId,
    at: time(c),
    stage: "INSPECT",
  };
  return s;
}
export function shelfAvailability(s, user) {
  return shelfConfig
    .map((slot) => ({
      ...slot,
      occupied: localParcels(s, user).filter(
        (p) => p.shelf === slot.id && p.custody === "CENTRE",
      ).length,
    }))
    .map((slot) => ({ ...slot, available: slot.occupied < slot.capacity }));
}
export function receiveAndStore(state, user, id, input, c) {
  c = { ...c, now: time(c) };
  active(state, user, c);
  const p = parcel(state, user, id);
  unblocked(state, p);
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
    throw Error(
      "Complete the inspection checks and physical storage confirmation.",
    );
  if (
    !shelfAvailability(state, user).some(
      (x) => x.id === input.shelf && x.available,
    )
  )
    throw Error(
      "Shelf is invalid or has no available capacity. Choose another shelf.",
    );
  const s = structuredClone(state),
    target = parcel(s, user, id);
  Object.assign(target, {
    collectStatus: "READY",
    status: "READY_FOR_PICKUP",
    custody: "CENTRE",
    shelf: input.shelf,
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
  return s;
}
export function verifyCollection(state, user, code, expectedId, c) {
  active(state, user, c);
  const value = String(code).trim();
  const p = state.parcels.find((p) => p.collectionCredential?.value === value);
  const token =
    p?.collectionCredential ||
    state.collectTestCredentials?.find((x) => x.value === value);
  if (!token || token.purpose !== "CUSTOMER_COLLECTION")
    throw Error(
      "Invalid customer collection code. Incoming credentials cannot authorize release.",
    );
  if (token.centreId !== user.centreId)
    throw Error(
      "Wrong Collection Centre. This code belongs to another centre.",
    );
  if (token.redeemedAt || p?.collectStatus === "COLLECTED")
    throw Error("This collection code has already been used.");
  if (token.expiresAt <= time(c))
    throw Error(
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
    throw Error("Code does not match the selected parcel.");
  unblocked(state, p);
  if (p.collectStatus !== "READY" || p.custody !== "CENTRE" || !p.shelf)
    throw Error("Parcel is not ready for collection.");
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
    throw Error(
      "Validation context missing or expired. Scan the collection code again.",
    );
  verifyCollection(state, user, v.value, id, c);
  if (!checks.parcel || !checks.condition || !checks.recipient)
    throw Error(
      "Complete all release safety checks before confirming physical handover.",
    );
  if (
    String(checks.holderAnswer).trim() !== p.collectionCredential.holderAnswer
  )
    throw Error(
      "Holder authorization failed. Check the separate demo collection PIN.",
    );
  const s = structuredClone(state),
    target = parcel(s, user, id);
  target.collectStatus = "COLLECTED";
  target.status = "COLLECTED";
  target.custody = "AUTHORIZED_COLLECTOR";
  target.releasedAt = time(c);
  target.collectionCredential.redeemedAt = time(c);
  target.releaseReceiptId = custody(s, target, user, "RELEASED", c, {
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
    throw Error(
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
