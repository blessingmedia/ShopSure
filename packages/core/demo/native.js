// Existing clocks timestamp real local demo events and expiry; tests inject time.
import { createStudioSeed, createStudioOrders } from "../studio/seed.js";
import {
  initializeSmartHandoff,
  createSmartOrder,
} from "../domain/smartHandoff.js";
import {
  inventoryVariant,
  updateInventoryProduct,
} from "../domain/inventory.js";
import { initializeCollectStorage } from "../domain/collectStorage.js";
import { profiles, shippingConfig, centres } from "../data/config.js";
import { validateDeliveryAddress } from "../domain/delivery.js";
import {
  fulfillmentGroups,
  quoteShipping,
  subtotalCents,
  validateCart,
  addLine,
} from "../domain/commerce.js";
import { validateListing, validateCollection } from "../studio/domain.js";
import { validateCustomerForm } from "../services/authMock.js";

export { profiles };
export function nativeSeed(now = Date.now()) {
  const base = createStudioSeed(now);
  return initializeCollectStorage(
    initializeSmartHandoff({
      ...base,
      nativeVersion: 1,
      onboarded: false,
      session: null,
      accounts: [],
      baskets: { guest: [] },
      wishlists: { guest: [] },
      preferences: {},
      orders: createStudioOrders(now),
      reservations: {},
      deliveryAssignments: [],
      collectShifts: {},
      collectReceiving: {},
      collectVerifications: {},
      collectPreferences: {},
      catalog: base.catalog.map((p) => ({
        ...p,
        variants: p.variants.map(inventoryVariant),
      })),
    }),
    now,
  );
}
export const owner = (s) => s.session?.id || "guest";
export const basket = (s) => s.baskets[owner(s)] || [];
export function switchProfile(s, profileId, enabled) {
  if (!enabled)
    throw Error("Demo accounts are available only in development builds.");
  const profile = profiles.find((p) => p.id === profileId);
  if (!profile) throw Error("Unknown demo profile.");
  return { ...s, session: { ...profile } };
}
export function signOut(s) {
  return { ...s, session: null };
}
export function setBasket(s, lines) {
  return { ...s, baskets: { ...s.baskets, [owner(s)]: lines } };
}
export function toggleWish(s, id) {
  const ids = s.wishlists[owner(s)] || [];
  return {
    ...s,
    wishlists: {
      ...s.wishlists,
      [owner(s)]: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    },
  };
}
export function localSignup(s, input, credential) {
  validateCustomerForm(input, "signup");
  if (
    typeof input.id !== "string" ||
    !input.id.startsWith("local-") ||
    s.accounts.some((a) => a.id === input.id)
  )
    throw Error("A unique local customer identity is required.");
  const contact = input.email.trim().toLowerCase();
  if (s.accounts.some((a) => a.contact === contact))
    throw Error(
      "A local demo account already uses this contact. Sign in instead.",
    );
  if (!credential?.salt || !credential?.hash)
    throw Error("Could not protect the local demo credential.");
  const account = {
    id: input.id,
    name: input.name.trim(),
    contact,
    role: "customer",
    credential,
  };
  const { credential: ignored, ...session } = account;
  let next = { ...s, accounts: [...s.accounts, account], session };
  // Only explicit customer authentication adopts the guest basket; role switching never does.
  next.baskets = {
    ...s.baskets,
    [account.id]: [...(s.baskets.guest || [])],
    guest: [],
  };
  next.wishlists = {
    ...s.wishlists,
    [account.id]: [...(s.wishlists.guest || [])],
    guest: [],
  };
  return next;
}
export function localSignin(s, contact, hash) {
  const account = s.accounts.find(
    (a) =>
      a.contact === contact.trim().toLowerCase() && a.credential.hash === hash,
  );
  if (!account) throw Error("These local demo credentials do not match.");
  const { credential, ...session } = account;
  let lines = s.baskets[account.id] || [];
  for (const line of s.baskets.guest || []) {
    const product = s.catalog.find((p) => p.id === line.id);
    lines = addLine(lines, product, line, line.qty);
  }
  return {
    ...s,
    session,
    baskets: { ...s.baskets, [account.id]: lines, guest: [] },
    wishlists: {
      ...s.wishlists,
      [account.id]: [
        ...new Set([
          ...(s.wishlists[account.id] || []),
          ...(s.wishlists.guest || []),
        ]),
      ],
      guest: [],
    },
  };
}
export function updateCustomerAccount(s, input) {
  const account = s.accounts.find((a) => a.id === s.session?.id);
  if (s.session?.role !== "customer" || !account)
    throw Error(
      "A local customer account is required to edit personal details.",
    );
  const name = String(input.name || "").trim(),
    contact = String(input.contact || "")
      .trim()
      .toLowerCase();
  if (!name || name.length > 80)
    throw Error("Enter a name between 1 and 80 characters.");
  validateCustomerForm({ email: contact }, "reset");
  if (s.accounts.some((a) => a.id !== account.id && a.contact === contact))
    throw Error("Another local account already uses this contact.");
  return {
    ...s,
    accounts: s.accounts.map((a) =>
      a.id === account.id ? { ...a, name, contact } : a,
    ),
    session: { ...s.session, name, contact },
  };
}
export function recordCustomerSupport(s, input, context) {
  if (!s.session || !["customer", "retailer"].includes(s.session.role))
    throw Error("Sign in to a customer account before recording a request.");
  const message = String(input.message || "").trim();
  if (message.length < 8 || message.length > 500)
    throw Error(
      "Describe your request in 8 characters or more, up to 500 characters.",
    );
  if (
    input.orderId &&
    !s.orders.some(
      (o) => o.id === input.orderId && o.customerId === s.session.id,
    )
  )
    throw Error("Choose your own order for this request.");
  const request = {
    id: context.id("SUP"),
    customerId: s.session.id,
    topic: String(input.topic || "General help").slice(0, 80),
    message,
    orderId: input.orderId || null,
    status: "Recorded locally",
    createdAt: context.now,
  };
  return { ...s, supportRequests: [request, ...(s.supportRequests || [])] };
}
export function checkout(s, destination, method, address, context) {
  if (!s.session || !["customer", "retailer"].includes(s.session.role))
    throw Error("Sign in to a customer demo account before checkout.");
  if (!["pickup", "home"].includes(method))
    throw Error("Choose delivery or collection.");
  const centre = centres.find((c) => c.enabled && c.town === destination);
  if (method === "pickup" && !centre)
    throw Error("Choose an enabled demo collection hub.");
  const lines = basket(s);
  if (!lines.length) throw Error("Your shopping bag is empty.");
  const errors = validateCart(
    lines,
    s.catalog.filter((p) => p.status === "Published"),
  );
  if (errors.length) throw Error(errors.join(" "));
  const quote = quoteShipping(
    fulfillmentGroups(lines, s.catalog),
    destination,
    shippingConfig,
  );
  if (quote.error) throw Error(quote.error);
  let deliveryAddress;
  if (method === "home") {
    if (!address || typeof address !== "object")
      throw Error(
        "Enter a recipient, full street address, supported service area and demo phone number.",
      );
    deliveryAddress = {
      name: String(address.name || ""),
      phone: String(address.phone || ""),
      street: String(address.street || ""),
      area: String(address.area || ""),
    };
    validateDeliveryAddress(
      destination,
      deliveryAddress,
      shippingConfig.homeTowns,
    );
  }
  const id = context.id("ORDER");
  const input = {
    id,
    customerId: s.session.id,
    customer: s.session.name,
    createdAt: context.now,
    method,
    town: destination,
    destination,
    centreId: method === "pickup" ? centre.id : null,
    address: deliveryAddress?.street || "",
    deliveryAddress,
    subtotalCents: subtotalCents(lines, s.catalog),
    shippingCents: quote.cents,
    totalCents: subtotalCents(lines, s.catalog) + quote.cents,
    payment: "DEMO_NO_PAYMENT",
    lines: lines.map((l) => ({
      ...l,
      sellerId: s.catalog.find((p) => p.id === l.id).sellerId,
    })),
  };
  const next = setBasket(createSmartOrder(s, input, context), []);
  if (s.preferences[s.session.id]?.orderUpdates === false) return next;
  return {
    ...next,
    notifications: [
      {
        id: `PLACED-${id}`,
        type: "ORDER_PLACED",
        customerId: s.session.id,
        orderId: id,
        title: "Demo order placed",
        body: `Your order ${id} has been recorded. No money was processed.`,
        at: context.now,
        read: false,
        demo: true,
      },
      ...(next.notifications || []),
    ],
  };
}
export function saveListing(s, input, target, context) {
  const user = s.session;
  if (
    user?.role !== "retailer" ||
    s.stores[user.sellerId]?.status !== "Approved"
  )
    throw Error("Approved retailer access required.");
  const existing = s.catalog.find((p) => p.id === input.id);
  if (existing && existing.sellerId !== user.sellerId)
    throw Error("You can edit only your own products.");
  const product = validateListing(
    { ...input, sellerId: user.sellerId },
    user,
    target,
  );
  const updated = existing
    ? updateInventoryProduct(existing, product)
    : product;
  return {
    ...s,
    catalog: [
      ...s.catalog.filter((p) => p.id !== product.id),
      {
        ...updated,
        updatedAt: context.now,
        createdAt: existing?.createdAt || context.now,
      },
    ],
  };
}
export function saveRetailerStore(s, input) {
  const user = s.session,
    current = s.stores[user?.sellerId];
  if (
    user?.role !== "retailer" ||
    !current ||
    current.status !== "Approved" ||
    input.id !== user.sellerId
  )
    throw Error("You can edit only your approved store.");
  if (
    (input.origin != null && input.origin !== current.origin) ||
    (input.location != null && input.location !== current.location) ||
    (input.status != null && input.status !== current.status)
  )
    throw Error(
      "Location, dispatch origin and approval changes require ShopSure review.",
    );
  const next = { ...current };
  for (const [key, limit] of [
    ["name", 70],
    ["description", 500],
    ["packagingNotes", 500],
  ]) {
    if (input[key] === undefined) continue;
    const value = String(input[key]).trim();
    if (value.length > limit || (key !== "packagingNotes" && !value))
      throw Error(
        "Add a store name and description within the displayed limits.",
      );
    next[key] = value;
  }
  if (input.hours !== undefined) {
    next.hours = { ...current.hours };
    for (const key of ["weekdays", "saturday", "sunday"]) {
      const value = String(input.hours[key] ?? "").trim();
      if (!value || value.length > 40)
        throw Error(
          "Enter collection hours or Closed, within 40 characters per day.",
        );
      next.hours[key] = value;
    }
  }
  if (input.payout !== undefined) {
    const { method, reference, currency } = input.payout;
    if (
      !["Bank transfer", "EcoCash demo", "Manual demo settlement"].includes(
        method,
      ) ||
      currency !== "USD" ||
      !/^DEMO-[A-Za-z0-9_-]{1,35}$/.test(reference)
    )
      throw Error(
        "Choose a demo payout method and fictional reference beginning DEMO-. No real payment details.",
      );
    next.payout = { method, reference, currency };
  }
  for (const key of ["cover", "logo"]) {
    if (input[key] === undefined) continue;
    if (
      input[key] !== current[key] &&
      input[key] !== null &&
      !(
        typeof input[key] === "string" &&
        input[key].startsWith("file://") &&
        input[key].length < 2048
      )
    )
      throw Error("Choose a local store photograph from your device.");
    next[key] =
      key === "cover" && input[key] === null
        ? "studio-store-cover.webp"
        : input[key];
  }
  return { ...s, stores: { ...s.stores, [current.id]: next } };
}
export function saveRetailerCollection(s, input) {
  const user = s.session;
  if (
    user?.role !== "retailer" ||
    s.stores[user.sellerId]?.status !== "Approved"
  )
    throw Error("Approved retailer access required.");
  const current = s.collections.find((c) => c.id === input.id);
  if (current && current.sellerId !== user.sellerId)
    throw Error("You can edit only your own collections.");
  const validated = validateCollection(
    {
      ...input,
      sellerId: user.sellerId,
      productIds: [...new Set(input.productIds || [])],
    },
    s.catalog,
    user,
  );
  return {
    ...s,
    collections: current
      ? s.collections.map((c) => (c.id === validated.id ? validated : c))
      : [...s.collections, validated],
  };
}
export function workspaceUrl(base, role, development) {
  if (!["admin", "superadmin"].includes(role))
    throw Error("Authorized administrative account required.");
  if (!base)
    throw Error(
      "Set EXPO_PUBLIC_WEB_URL to a reachable web server, then restart Expo.",
    );
  let url;
  try {
    url = new URL(base);
  } catch {
    throw Error("The configured web workspace URL is invalid.");
  }
  if (
    ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(url.hostname) ||
    url.username ||
    url.password
  )
    throw Error(
      "Use a reachable HTTPS host or an explicit development LAN address without credentials.",
    );
  if (url.protocol !== "https:" && !(development && url.protocol === "http:"))
    throw Error("Web workspaces require HTTPS outside development.");
  url.pathname = role === "admin" ? "/operations" : "/control";
  url.search = "";
  url.hash = "";
  return url.toString();
}
