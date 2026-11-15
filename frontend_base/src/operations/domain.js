// Existing real clocks enforce invitation expiry, audit timestamps and reporting windows; native workflows remain unchanged.
import { organizations, courierProfiles } from "../domain/courier.js";
import { hasPlatformAccess } from "../domain/platformAccess.js";
import { assignPickup } from "../domain/smartHandoff.js";
import {
  initializeCollectStorage,
  configureStorage,
  packageTypes,
} from "../domain/collectStorage.js";

export const DAY = 86400000;
export const reviewChecks = {
  documents: "Business documents reviewed",
  identity: "Demo identity check reviewed",
  adult: "Demo adulthood (18+) check reviewed",
  category: "Business category is appropriate",
  products: "Proposed product categories are suitable",
};
export function authorizeAdmin(user, state = {}) {
  const provisioned =
    user?.id === "admin-demo" ||
    state.control?.accounts?.[user?.id]?.role === "admin" ||
    state.operations?.invitations?.some(
      (i) =>
        i.status === "Accepted" &&
        i.role === "admin" &&
        i.accountId === user?.id,
    );
  if (!provisioned || !hasPlatformAccess(state, user, "admin"))
    throw Error("An authorized Operations administrator is required.");
}
export function reviewRetailer(
  user,
  application,
  decision,
  checks,
  reason,
  notes = "",
  state = {},
) {
  authorizeAdmin(user, state);
  if (
    !application ||
    !["Pending", "In review", "Changes requested"].includes(application.status)
  )
    throw Error("This application is no longer awaiting review.");
  if (!["Approved", "Rejected", "Changes requested"].includes(decision))
    throw Error("Choose an allowed review decision.");
  if (
    decision === "Approved" &&
    (!Object.keys(reviewChecks).every((k) => checks[k]) ||
      !application.documentStatus ||
      !application.identityStatus ||
      !application.adultStatus)
  )
    throw Error(
      "Complete all mandatory checks. Missing documents or eligibility evidence must be requested from the applicant.",
    );
  if (decision !== "Approved" && !reason?.trim())
    throw Error("Enter a reason for this decision.");
  const event = {
    actor: user.id,
    action: decision,
    at: Date.now(),
    reason: reason?.trim() || "Mandatory demo checks reviewed",
    previous: application.status,
  };
  return {
    ...application,
    status: decision,
    reviewChecks: checks,
    reviewedBy: user.id,
    reviewedAt: event.at,
    reviewNotes: notes.trim().slice(0, 500),
    decisionReason: reason?.trim().slice(0, 500) || "",
    history: [event, ...(application.history || [])],
  };
}
export function eligibleCouriers(batch) {
  const origin = batch.pickupLocation?.origin || batch.origin || "Harare";
  return courierProfiles.filter(
    (p) =>
      p.accountStatus === "ACTIVE" &&
      p.invitationStatus === "ACCEPTED" &&
      p.permissions.includes("RETAILER_PICKUP") &&
      organizations.some(
        (o) =>
          o.organizationId === p.organizationId &&
          o.approvalState === "APPROVED" &&
          o.operationalStatus === "ACTIVE" &&
          o.supportedServiceAreas.includes(origin),
      ),
  );
}
const uid = (prefix) =>
  `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
export const invitationStatus = (i, now = Date.now()) =>
  i.status === "Pending" && i.expiresAt <= now ? "Expired" : i.status;
export function operationsAction(state, user, action, input = {}) {
  authorizeAdmin(user, state);
  let s = structuredClone(initializeCollectStorage(state));
  s.operations ||= {
    invitations: [],
    cases: [],
    preferences: {},
    read: [],
    notifications: [],
  };
  const op = s.operations,
    now = Date.now();
  let target = input.id || action,
    previous;
  if (action === "assign") {
    const batch = s.pickupBatches.find((b) => b.batchId === input.id);
    const courier =
      batch && eligibleCouriers(batch).find((p) => p.id === input.courierId);
    if (!courier) throw Error("Choose an eligible courier for this route.");
    if (batch.assignedCourierId && !input.reason?.trim())
      throw Error("Give a reason for reassignment.");
    previous = batch.assignedCourierId || "Unassigned";
    s = assignPickup(s, user, input.id, courier.id, {
      start: now,
      end: now + 4 * 3600000,
    });
    s.pickupBatches.find((b) => b.batchId === input.id).organizationId =
      courier.organizationId;
  } else if (action === "invite") {
    if (!["retailer", "deliverer", "pickup"].includes(input.role))
      throw Error("This staff role cannot be provisioned by Operations.");
    const validScope =
      input.role === "deliverer"
        ? organizations.some(
            (o) =>
              o.organizationId === input.scope &&
              o.approvalState === "APPROVED",
          )
        : input.role === "pickup"
          ? s.collectionCentres.some(
              (c) =>
                c.centreId === input.scope && c.operationalStatus === "ACTIVE",
            )
          : !!s.stores[input.scope] && input.approved === true;
    if (!validScope)
      throw Error("Choose an approved organization or active centre scope.");
    if (!/^\S+@\S+\.\S+$/.test(input.email || "") || !input.name?.trim())
      throw Error("Enter a name and valid email address.");
    if (![1, 3, 7, 14].includes(Number(input.days)))
      throw Error("Choose a valid expiration.");
    if (
      op.invitations.some(
        (i) =>
          i.email.toLowerCase() === input.email.toLowerCase() &&
          invitationStatus(i) === "Pending" &&
          i.scope === input.scope,
      )
    )
      throw Error(
        "A pending invitation already exists for this recipient and scope.",
      );
    target = uid("INV");
    op.invitations.unshift({
      id: target,
      name: input.name.trim().slice(0, 80),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      scope: input.scope,
      status: "Pending",
      createdAt: now,
      expiresAt: now + Number(input.days) * DAY,
      createdBy: user.id,
      delivery: "Simulated — no email sent",
    });
  } else if (["revoke", "resend"].includes(action)) {
    const i = op.invitations.find((i) => i.id === input.id);
    if (i && !["retailer", "deliverer", "pickup"].includes(i.role))
      throw Error(
        "Privileged administrator invitations are managed in ShopSure Control.",
      );
    if (!i || !["Pending", "Expired"].includes(invitationStatus(i)))
      throw Error("Only pending or expired invitations can be changed.");
    previous = invitationStatus(i);
    if (action === "revoke") i.status = "Revoked";
    else {
      i.status = "Pending";
      i.expiresAt = now + 7 * DAY;
      i.resentAt = now;
    }
  } else if (action === "case") {
    if (
      !input.title?.trim() ||
      !input.description ||
      input.description.trim().length < 8
    )
      throw Error("Add a subject and a description of at least 8 characters.");
    if (!["High", "Medium", "Low"].includes(input.priority))
      throw Error("Choose a priority.");
    if (
      input.relatedId &&
      ![
        ...s.orders.map((o) => o.id),
        ...s.shipments.map((o) => o.shipmentId),
        ...s.parcels.map((o) => o.parcelId),
        ...s.pickupBatches.map((o) => o.batchId),
        ...s.collectionCentres.map((o) => o.centreId),
      ].includes(input.relatedId)
    )
      throw Error("Choose an existing related record.");
    target = uid("SUP");
    op.cases.unshift({
      id: target,
      title: input.title.trim().slice(0, 100),
      description: input.description.trim().slice(0, 1000),
      priority: input.priority,
      category: input.category || "Order problem",
      relatedId: input.relatedId,
      status: "Open",
      createdAt: now,
      notes: [],
      assignedTo: null,
    });
  } else if (action === "caseUpdate") {
    const own = op.cases.find((c) => c.id === input.id);
    const external = (input.sources || []).find((c) => c.id === input.id);
    if (!own && !external)
      throw Error("Case no longer exists. Refresh and try again.");
    if (
      input.status &&
      !["Open", "In progress", "Awaiting information", "Resolved"].includes(
        input.status,
      )
    )
      throw Error("Choose an allowed case status.");
    if (input.status === "Resolved" && !input.note?.trim())
      throw Error("Enter a resolution note before resolving this case.");
    const c = own || { ...external, notes: [], sourceId: external.id };
    if (!own) op.cases.push(c);
    previous = c.status;
    if (input.status) c.status = input.status;
    if (input.assign) c.assignedTo = user.id;
    if (input.note?.trim())
      c.notes.unshift({
        text: input.note.trim().slice(0, 1000),
        actor: user.id,
        at: now,
      });
    c.updatedAt = now;
    // Case resolution never clears a custody block or changes a parcel's state.
  } else if (action === "storage") {
    s = configureStorage(s, user, input);
    target = input.locationId;
  } else if (action === "centre") {
    if (!input.name?.trim() || !input.town || !input.address?.trim())
      throw Error("Complete centre name, town and location details.");
    target = uid("CENTRE").toLowerCase();
    s.collectionCentres.push({
      centreId: target,
      name: input.name.trim(),
      town: input.town,
      address: input.address.trim(),
      operationalStatus: "SETUP",
      configuredStorageLocations: [],
      hours: "Not verified",
    });
  } else if (action === "centreUpdate") {
    const centre = s.collectionCentres.find((c) => c.centreId === input.id);
    if (!centre) throw Error("Centre not found.");
    if (!["ACTIVE", "UNAVAILABLE", "SETUP"].includes(input.status))
      throw Error("Choose a centre status.");
    if (input.status === "ACTIVE" && centre.operationalStatus === "SETUP")
      throw Error(
        "Centre activation requires verified onboarding through the production provisioning service.",
      );
    if (
      input.status === "UNAVAILABLE" &&
      s.parcels.some(
        (p) =>
          p.centreId === input.id &&
          p.custody === "CENTRE" &&
          p.collectStatus !== "COLLECTED",
      )
    )
      throw Error(
        "Stored parcels must be safely relocated before deactivating this centre.",
      );
    previous = centre.operationalStatus;
    centre.operationalStatus = input.status;
    if (input.hours) centre.hours = input.hours.slice(0, 100);
  } else if (action === "location") {
    const centre = s.collectionCentres.find(
      (c) => c.centreId === input.centreId,
    );
    if (!centre || !input.code?.trim() || !input.zone?.trim())
      throw Error("Choose a centre, zone and shelf code.");
    if (
      !Number.isInteger(input.capacity) ||
      input.capacity < 1 ||
      input.capacity > 1000
    )
      throw Error("Capacity must be between 1 and 1,000 parcel slots.");
    if (
      !input.types?.length ||
      input.types.some((t) => !packageTypes.includes(t))
    )
      throw Error("Choose supported package types.");
    const zoneId = `${centre.centreId}:${input.zone.trim().toUpperCase()}`;
    target = `${centre.centreId}:${input.code.trim().toUpperCase()}`;
    if (s.storageLocations.some((l) => l.locationId === target))
      throw Error("A shelf with this code already exists.");
    if (!s.storageZones.some((z) => z.zoneId === zoneId))
      s.storageZones.push({
        zoneId,
        centreId: centre.centreId,
        zoneName: input.zone.trim(),
        status: "ACTIVE",
      });
    s.storageLocations.push({
      locationId: target,
      centreId: centre.centreId,
      zoneId,
      displayCode: input.code.trim().toUpperCase(),
      capacity: input.capacity,
      occupiedCapacity: 0,
      acceptedPackageTypes: input.types,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    });
    centre.configuredStorageLocations.push(target);
  } else if (action === "settings") {
    if (!input.name?.trim()) throw Error("Enter your display name.");
    op.preferences = {
      name: input.name.trim().slice(0, 80),
      notifications: input.notifications || {},
      density: input.density === "Compact" ? "Compact" : "Comfortable",
    };
  } else if (action === "export") {
    if (!input.id || !Number.isInteger(input.count) || input.count < 0)
      throw Error("Choose a valid export dataset.");
    target = `export:${input.id}`;
  } else if (action === "read") {
    op.read = [...new Set([...op.read, ...(input.ids || [])])];
    return s;
  } else if (action === "notifyReview") {
    op.notifications.unshift({
      id: uid("NOTICE"),
      title: input.title,
      target: input.target,
      at: now,
    });
    s.notifications.unshift({
      id: uid("REVIEW"),
      type: "RETAILER_REVIEW",
      customerId: input.customerId,
      sellerId: input.sellerId,
      title: input.title,
      body: input.body,
      at: now,
      read: false,
      route: { tab: "Overview" },
    });
  } else throw Error("Unknown Operations action.");
  s.handoffAudit.push({
    eventId: uid("OPS"),
    type: `OPS_${action.toUpperCase()}`,
    entityId: target,
    actorId: user.id,
    at: now,
    previous,
    reason: input.reason || input.note || null,
    result: "Committed",
    ...(action === "export" ? { recordCount: input.count } : {}),
  });
  return s;
}
export function caseRecords(s, requests = []) {
  const overrides = s.operations?.cases || [];
  const exceptions = (s.exceptions || []).map((e, i) => ({
    id: e.exceptionId || e.id || `EX-${i}`,
    title: e.reason || e.type || "Operational exception",
    description:
      e.message ||
      e.reason ||
      e.type ||
      "Review the associated custody and audit records.",
    category: "Delivery exception",
    priority: "High",
    relatedId: e.orderId || e.parcelId || e.batchId || e.shipmentId,
    status: e.status === "RESOLVED" ? "Resolved" : "Open",
    createdAt: e.at || e.createdAt,
    source: "Shared exception",
    notes: [],
  }));
  const support = requests.map((r) => ({
    ...r,
    title: r.topic,
    description: r.message,
    relatedId: r.orderId,
    category: "Customer request",
    priority: "Medium",
    status: "Open",
    source: "Customer support",
    notes: [],
  }));
  return [...overrides, ...exceptions, ...support].filter(
    (r, i, a) => a.findIndex((x) => x.id === r.id) === i,
  );
}
export const orderTotal = (o) =>
  o.totalCents ?? (o.lines || []).reduce((v, l) => v + l.priceCents * l.qty, 0);
export const inRange = (at, days, now = Date.now()) =>
  !days ||
  (Number.isFinite(at) &&
    at >=
      Math.floor((now + 7200000) / DAY) * DAY - 7200000 - (days - 1) * DAY &&
    at <= now);
export function metrics(s, retailers, now = Date.now()) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Harare",
  }).format(now);
  return {
    today: s.orders.filter(
      (o) =>
        Number.isFinite(o.createdAt) &&
        new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Harare" }).format(
          o.createdAt,
        ) === today,
    ).length,
    awaiting: s.pickupBatches.filter(
      (b) =>
        b.handoffState === "PENDING_COLLECTION" &&
        !["CANCELLED", "COLLECTED"].includes(b.status),
    ).length,
    exceptions: (s.exceptions || []).filter((e) => e.status !== "RESOLVED")
      .length,
    pending:
      retailers.filter((r) => ["Pending", "In review"].includes(r.status))
        .length +
      (s.catalog || []).filter((p) => p.status === "Submitted for Review")
        .length,
  };
}
export function dailyOrders(orders, days, now = Date.now()) {
  const key = (at) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Harare" }).format(at);
  return Array.from({ length: days }, (_, i) => {
    const at = now - (days - i - 1) * DAY;
    return {
      at,
      label: new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "Africa/Harare",
      }).format(at),
      value: orders.filter((o) => key(o.createdAt) === key(at)).length,
    };
  });
}
export function csv(rows, columns) {
  const escape = (value) =>
    `"${String(value ?? "")
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""')}"`;
  return (
    "\uFEFF" +
    [
      columns.map(escape).join(","),
      ...rows.map((r) => columns.map((c) => escape(r[c])).join(",")),
    ].join("\r\n")
  );
}
export function exportCsv(rows, columns, name) {
  const url = URL.createObjectURL(
    new Blob([csv(rows, columns)], { type: "text/csv;charset=utf-8;" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `shopsure-${name}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
