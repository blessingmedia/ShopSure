// Governance extends existing identities/invitations in the canonical snapshot.
// Clocks and UUIDs represent actual demo actions, never illustrative live telemetry.
import { profiles } from "../data/config.js";
import { hasPlatformAccess } from "../domain/platformAccess.js";
export const DAY = 86400000;
export const configurationDefaults = {
  marketplaceStatus: "Active",
  categories: ["Women", "Men", "Jewelry", "Bags", "Shoes", "Accessories"],
  corridor: "Harare–Gweru",
  currency: "USD",
  reviewHours: 48,
  minimumAge: 18,
  approvalRequired: true,
  verificationRequired: true,
  invitationDays: 7,
  platformUpdates: false,
};
export function configuration(s) {
  return { ...configurationDefaults, ...s.control?.configuration?.values };
}
export function accounts(s, legacy = { admins: [] }) {
  const invitations = s.operations?.invitations || [];
  const identities = [
    ...profiles,
    ...invitations
      .filter(
        (i) =>
          i.status === "Accepted" && ["admin", "superadmin"].includes(i.role),
      )
      .map((i) => ({
        id: i.accountId,
        name: i.name,
        email: i.email,
        role: i.role,
        scope: i.scope,
      })),
  ];
  return identities
    .filter((p, i) => identities.findIndex((v) => v.id === p.id) === i)
    .map((p) => ({
      ...p,
      status:
        p.role === "admin" &&
        legacy.admins?.find((a) => a.id === p.id)?.active === false
          ? "Suspended"
          : "Active",
      scope:
        p.scope ||
        p.centreId ||
        p.organizationId ||
        (p.role === "superadmin"
          ? "Platform-wide"
          : p.role === "admin"
            ? "Operations"
            : p.sellerId || "Own account"),
      ...s.control?.accounts?.[p.id],
    }));
}
export function isOwner(s, user) {
  return (
    user?.role === "superadmin" &&
    hasPlatformAccess(s, user, "superadmin") &&
    accounts(s).some(
      (a) =>
        a.id === user.id && a.role === "superadmin" && a.status === "Active",
    )
  );
}
export function initializeControl(state) {
  const s = structuredClone(state);
  s.control ||= {};
  s.control.accounts ||= {};
  s.control.configuration ||= {
    version: 1,
    values: { ...configurationDefaults },
    updatedAt: null,
  };
  s.control.audit ||= [];
  s.control.roleRequests ||= [];
  s.control.reviews ||= [];
  s.control.preferences ||= {};
  return s;
}
function audit(s, user, action, target, previous, next, now) {
  s.control.audit.unshift({
    id: `AUD-${crypto.randomUUID()}`,
    actor: user.id,
    actorName: user.name || user.id,
    actorRole: user.role,
    action,
    target,
    at: now,
    result: "Completed",
    previous: previous ?? null,
    next: next ?? null,
  });
}
function targetAccount(s, id) {
  const a = accounts(s).find((a) => a.id === id);
  if (!a) throw Error("This account is no longer available.");
  return a;
}
function guardRemoval(s, user, a) {
  if (a.id === user.id)
    throw Error(
      "You cannot suspend, revoke or change your own privileged access.",
    );
  if (
    a.role === "superadmin" &&
    a.status === "Active" &&
    accounts(s).filter((a) => a.role === "superadmin" && a.status === "Active")
      .length <= 1
  )
    throw Error("You cannot remove the last active Superadmin.");
}
export function validateConfiguration(s, values) {
  if (
    !Array.isArray(values.categories) ||
    !values.categories.length ||
    values.categories.some(
      (c) =>
        ![
          "Women",
          "Men",
          "Jewelry",
          "Bags",
          "Shoes",
          "Accessories",
          "Vintage",
        ].includes(c),
    ) ||
    new Set(values.categories).size !== values.categories.length
  )
    throw Error("Choose supported product categories.");
  if (
    (s.catalog || []).some(
      (p) => p.status !== "Archived" && !values.categories.includes(p.category),
    )
  )
    throw Error(
      "An actively used category cannot be removed without a migration plan.",
    );
  if (Object.keys(values).some((k) => !Object.hasOwn(configurationDefaults, k)))
    throw Error("This configuration field is not supported.");
  if (
    !["Active", "Paused"].includes(values.marketplaceStatus) ||
    values.corridor !== "Harare–Gweru"
  )
    throw Error(
      "Choose the supported Harare–Gweru pilot corridor and a valid marketplace state.",
    );
  if (!["USD", "ZAR", "ZWG"].includes(values.currency))
    throw Error("Choose a supported currency.");
  if (
    !Number.isInteger(values.reviewHours) ||
    values.reviewHours < 1 ||
    values.reviewHours > 168
  )
    throw Error("Review target must be 1–168 hours.");
  if (
    !Number.isInteger(values.minimumAge) ||
    values.minimumAge < 18 ||
    values.minimumAge > 100
  )
    throw Error("Minimum retailer age must be 18–100.");
  if (values.approvalRequired !== true || values.verificationRequired !== true)
    throw Error(
      "Retailer approval and custody verification are mandatory safety policies.",
    );
  if (
    ![1, 3, 7, 14].includes(values.invitationDays) ||
    typeof values.platformUpdates !== "boolean"
  )
    throw Error("Choose supported invitation and notification preferences.");
  return values;
}
export function controlAction(
  state,
  user,
  action,
  input = {},
  now = Date.now(),
) {
  if (!isOwner(state, user))
    throw Error("An active Superadmin session is required.");
  const s = initializeControl(state),
    c = s.control;
  let previous,
    next,
    target = input.id || action;
  if (action === "invite") {
    if (!input.name?.trim() || !/^\S+@\S+\.\S+$/.test(input.email || ""))
      throw Error("Enter a name and valid email address.");
    if (input.role !== "admin" || input.scope !== "Operations")
      throw Error(
        "Administrator invitations must use the reviewed Operations scope.",
      );
    s.operations ||= { invitations: [] };
    s.operations.invitations ||= [];
    if (
      s.operations.invitations.some(
        (i) =>
          i.email === input.email.trim().toLowerCase() &&
          i.status === "Pending" &&
          i.expiresAt > now,
      )
    )
      throw Error("An invitation is already pending for this recipient.");
    target = `INV-${crypto.randomUUID()}`;
    next = {
      id: target,
      name: input.name.trim().slice(0, 80),
      email: input.email.trim().toLowerCase(),
      role: "admin",
      scope: "Operations",
      status: "Pending",
      reviewStatus: "Approved by Superadmin",
      createdBy: user.id,
      createdAt: now,
      expiresAt: now + configuration(s).invitationDays * DAY,
      delivery: "Demo only — no email sent",
    };
    s.operations.invitations.unshift(next);
  } else if (
    ["accept-invitation", "resend-invitation", "revoke-invitation"].includes(
      action,
    )
  ) {
    const i = s.operations?.invitations?.find(
      (i) => i.id === input.id && i.role === "admin",
    );
    if (!i || !["Pending", "Expired"].includes(i.status))
      throw Error("This administrator invitation is no longer pending.");
    previous = { status: i.status, expiresAt: i.expiresAt };
    if (action === "accept-invitation") {
      if (i.expiresAt <= now)
        throw Error(
          "This invitation has expired. Resend it before demo acceptance.",
        );
      i.status = "Accepted";
      i.acceptedAt = now;
      i.accountId = `invited-${i.id}`;
      c.accounts[i.accountId] = {
        role: i.role,
        scope: i.scope,
        status: "Active",
        createdAt: now,
      };
    } else if (action === "revoke-invitation") i.status = "Revoked";
    else {
      i.status = "Pending";
      i.expiresAt = now + configuration(s).invitationDays * DAY;
      i.resentAt = now;
    }
    next = { status: i.status, expiresAt: i.expiresAt };
  } else if (action === "account-status") {
    const a = targetAccount(s, input.id);
    if (!["Active", "Suspended"].includes(input.status))
      throw Error("Choose an allowed account state.");
    if (input.status === "Suspended") guardRemoval(s, user, a);
    if (!input.reason?.trim())
      throw Error("Give a reason for this access change.");
    previous = { status: a.status };
    c.accounts[a.id] = {
      ...c.accounts[a.id],
      role: a.role,
      scope: a.scope,
      status: input.status,
    };
    next = { status: input.status, reason: input.reason.trim().slice(0, 500) };
  } else if (action === "request-role") {
    const a = targetAccount(s, input.id);
    guardRemoval(s, user, a);
    if (
      !["admin", "superadmin"].includes(a.role) ||
      !["admin", "superadmin"].includes(input.role)
    )
      throw Error("Only privileged administrator roles can be reviewed here.");
    if (a.role === input.role) throw Error("Choose a different role.");
    if (!input.reason?.trim())
      throw Error("Explain why this role change is needed.");
    if (
      c.roleRequests.some((r) => r.accountId === a.id && r.status === "Pending")
    )
      throw Error("This account already has a pending role request.");
    target = `ROLE-${crypto.randomUUID()}`;
    next = {
      id: target,
      accountId: a.id,
      from: a.role,
      to: input.role,
      scope: input.role === "superadmin" ? "Platform-wide" : "Operations",
      reason: input.reason.trim().slice(0, 500),
      requestedBy: user.id,
      at: now,
      status: "Pending",
    };
    c.roleRequests.unshift(next);
  } else if (action === "decide-role") {
    const r = c.roleRequests.find((r) => r.id === input.id);
    if (!r || r.status !== "Pending")
      throw Error("This role request is no longer pending.");
    const a = targetAccount(s, r.accountId);
    guardRemoval(s, user, a);
    if (a.role !== r.from)
      throw Error(
        "Account access changed since this request. Request a new review.",
      );
    if (!["Approved", "Declined"].includes(input.decision))
      throw Error("Choose an allowed decision.");
    previous = { role: a.role, status: r.status };
    r.status = input.decision;
    r.reviewedBy = user.id;
    r.reviewedAt = now;
    if (input.decision === "Approved")
      c.accounts[a.id] = {
        ...c.accounts[a.id],
        role: r.to,
        scope: r.scope,
        status: a.status,
      };
    next = {
      role: input.decision === "Approved" ? r.to : a.role,
      status: r.status,
      accountId: a.id,
    };
  } else if (action === "configuration") {
    const values = validateConfiguration(s, input.values);
    if (input.version !== c.configuration.version)
      throw Error(
        "Configuration changed in another tab. Reload before reviewing again.",
      );
    previous = { ...configuration(s) };
    next = { ...values };
    c.configuration = {
      version: c.configuration.version + 1,
      values: next,
      updatedAt: now,
      updatedBy: user.id,
    };
  } else if (action === "start-review") {
    const a = targetAccount(s, input.id);
    if (!["admin", "superadmin", "deliverer", "pickup"].includes(a.role))
      throw Error("Choose an account with staff access.");
    if (
      c.reviews.some(
        (r) =>
          r.accountId === a.id &&
          ["Pending", "Change requested"].includes(r.status),
      )
    )
      throw Error("This account already has an open review.");
    target = `REV-${crypto.randomUUID()}`;
    next = {
      id: target,
      accountId: a.id,
      role: a.role,
      scope: a.scope,
      status: "Pending",
      dueAt: now + 7 * DAY,
      createdAt: now,
      createdBy: user.id,
      notes: "",
      history: [],
    };
    c.reviews.unshift(next);
  } else if (action === "review") {
    const r = c.reviews.find((r) => r.id === input.id);
    if (!r || !["Pending", "Change requested"].includes(r.status))
      throw Error("This review is already complete.");
    const a = targetAccount(s, r.accountId);
    if (
      ["Confirmed", "Resolved"].includes(input.decision) &&
      (a.role !== r.role || a.scope !== r.scope)
    )
      throw Error(
        "This account scope changed during review. Start a new review for the current access.",
      );
    if (
      !["Confirmed", "Change requested", "Resolved", "Access revoked"].includes(
        input.decision,
      )
    )
      throw Error("Choose a review decision.");
    if (input.decision === "Resolved" && r.status !== "Change requested")
      throw Error("Only a requested change can be resolved.");
    if (
      ["Change requested", "Access revoked", "Resolved"].includes(
        input.decision,
      ) &&
      !input.notes?.trim()
    )
      throw Error("Add review notes explaining this decision.");
    if (input.decision === "Access revoked") {
      guardRemoval(s, user, a);
      c.accounts[a.id] = {
        ...c.accounts[a.id],
        role: a.role,
        scope: a.scope,
        status: "Suspended",
      };
    }
    previous = { status: r.status };
    r.status = input.decision;
    r.notes = (input.notes || "").trim().slice(0, 500);
    r.reviewedBy = user.id;
    r.reviewedAt = now;
    r.history.push({
      decision: r.status,
      notes: r.notes,
      at: now,
      actor: user.id,
    });
    next = { status: r.status, accountId: r.accountId };
  } else if (action === "preferences") {
    if (
      !input.name?.trim() ||
      !["light", "dark", "system"].includes(input.appearance) ||
      !["Africa/Harare", "UTC"].includes(input.timezone) ||
      !["medium", "iso"].includes(input.dateFormat)
    )
      throw Error("Choose valid profile and appearance preferences.");
    previous = c.preferences[user.id] || null;
    next = {
      name: input.name.trim().slice(0, 80),
      appearance: input.appearance,
      timezone: input.timezone,
      dateFormat: input.dateFormat,
      securityAlerts: !!input.securityAlerts,
      adminActivity: !!input.adminActivity,
      platformUpdates: !!input.platformUpdates,
    };
    c.preferences[user.id] = next;
  } else throw Error("This governance action is not supported.");
  audit(s, user, action, target, previous, next, now);
  return s;
}
function legacyEventId(prefix, e) {
  const value = JSON.stringify([
    e.at,
    e.actorId || e.actor,
    e.type || e.action || e.message,
    e.entityId || e.productId || e.batchId || e.orderId,
  ]);
  let hash = 2166136261;
  for (const ch of value) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return `${prefix}-${e.at}-${(hash >>> 0).toString(16)}`;
}
export function auditEvents(s) {
  return [
    ...(s.control?.audit || []),
    ...(s.handoffAudit || []).map((e) => ({
      id: e.eventId || e.id || legacyEventId("HANDOFF", e),
      actor: e.actorId || e.actor || "System",
      actorRole: e.role || "Staff",
      action: e.type || e.action || e.message || "Custody event",
      target: e.entityId || e.batchId || e.orderId || "Logistics",
      at: e.at,
      result: e.result || "Completed",
    })),
    ...(s.audit || []).map((e) => ({
      id: e.id || legacyEventId("STUDIO", e),
      actor: e.actor || "System",
      actorRole: "Staff",
      action: e.message || e.action || "Catalog event",
      target: e.productId || "Catalog",
      at: e.at,
      result: "Completed",
    })),
  ].sort((a, b) => b.at - a.at);
}
