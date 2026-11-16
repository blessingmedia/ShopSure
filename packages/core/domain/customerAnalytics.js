// Date.now defaults define real observation windows; callers can inject now for deterministic tests.
// Explicit demo observations, never an identity service or a source of permissions.
const DAY = 86400000;
const within = (at, days, now) =>
  Number.isFinite(at) &&
  at <= now &&
  at >= Math.floor((now + 7200000) / DAY) * DAY - 7200000 - (days - 1) * DAY;
export function recordCustomerEvent(state, input) {
  if (
    !["signup", "login"].includes(input.type) ||
    !/^[a-f0-9]{64}$/.test(input.key) ||
    !Number.isFinite(input.at) ||
    !input.id
  )
    throw Error("Invalid customer activity event.");
  const s = structuredClone(state);
  s.customerActivity ||= {
    accounts: [],
    events: [],
    startedAt: input.at,
    source: "LOCAL_DEMO",
  };
  const activity = s.customerActivity;
  if (activity.events.some((e) => e.id === input.id)) return s;
  let account = activity.accounts.find((a) => a.key === input.key);
  if (!account) {
    account = { key: input.key, createdAt: null, lastActiveAt: input.at };
    activity.accounts.push(account);
  }
  const newSignup = input.type === "signup" && account.createdAt === null;
  if (newSignup) account.createdAt = input.at;
  account.lastActiveAt = Math.max(account.lastActiveAt, input.at);
  if (input.type === "login" || newSignup)
    activity.events.push({
      id: input.id,
      type: input.type,
      key: input.key,
      at: input.at,
    });
  return s;
}
export function customerInsights(s, days = 30, now = Date.now()) {
  const {
    accounts = [],
    events = [],
    startedAt = null,
  } = s.customerActivity || {};
  const eligible = accounts.filter(
    (a) => Number.isFinite(a.createdAt) && a.createdAt <= now - 30 * DAY,
  );
  const inactive = eligible.filter((a) => a.lastActiveAt < now - 30 * DAY);
  return {
    signups: accounts.filter((a) => within(a.createdAt, days, now)).length,
    active: accounts.filter((a) => within(a.lastActiveAt, days, now)).length,
    signIns: events.filter((e) => e.type === "login" && within(e.at, days, now))
      .length,
    registered: accounts.filter((a) => Number.isFinite(a.createdAt)).length,
    eligible: eligible.length,
    inactive: inactive.length,
    churnPercent: eligible.length
      ? Math.round((inactive.length / eligible.length) * 100)
      : null,
    startedAt,
  };
}
export function commerceInsights(s, days = 30, now = Date.now()) {
  const orders = (s.orders || []).filter(
    (o) =>
      within(o.createdAt, days, now) &&
      !["Cancelled", "CANCELLED"].includes(o.status),
  );
  const payments = (s.payments || []).filter(
    (p) =>
      within(p.at || p.capturedAt, days, now) &&
      Number.isSafeInteger(p.amountCents) &&
      p.amountCents >= 0 &&
      ["CAPTURED", "REFUNDED"].includes(p.status),
  );
  const captures = payments.filter((p) => p.status === "CAPTURED");
  return {
    orders: orders.length,
    orderValueCents: orders.reduce((sum, o) => sum + (o.totalCents || 0), 0),
    sales: Array.isArray(s.payments)
      ? [...new Set(captures.map((p) => p.orderId))].length
      : null,
    revenueCents: Array.isArray(s.payments)
      ? payments.reduce(
          (sum, p) =>
            sum + (p.status === "CAPTURED" ? p.amountCents : -p.amountCents),
          0,
        )
      : null,
    paymentFeed: Array.isArray(s.payments),
  };
}
export async function contactKey(contact) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(contact.trim().toLowerCase()),
  );
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
