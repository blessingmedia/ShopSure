import { registerRetailerCommissionRead } from "./retailer-commission-read.js";
import { randomUUID } from "node:crypto";
import { registerPilotStoreSettings } from "./pilot-store-settings.js";
import { registerTrends } from "./trends.js";
import { registerTrendsEditor } from "./trends-editor.js";
import {
  listPilotCollectionCities,
  listPilotCollectionOptions,
  registerPilotCollectionRates,
} from "./pilot-collection-rates.js";
import {
  readPilotOperatingPolicy,
  registerPilotOperatingPolicy,
} from "./pilot-operating-policy.js";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createVisualSearch, maxQueryPhotoBytes } from "./visual-search.js";
import { customerHasPremium } from "./premium.js";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { z } from "zod";
import { listingCategories } from "../../../packages/core/studio/domain.js";
import { createCatalogueSearch } from "./catalogue-search.js";
import {
  audit,
  cart,
  checkout,
  checkoutPreview,
  customerTransaction,
  readCheckoutCart,
  fulfill,
  getCustomerOrder,
  listOrders,
  pickupCode,
  updateCart,
} from "./commerce.js";
import { transaction } from "./db.js";
import { registerCustomerWishlist } from "./customer-wishlist.js";
import { registerCustomerPreferences } from "./customer-preferences.js";
import { registerCustomerNotifications } from "./customer-notifications.js";
import {
  changeCustomerEnrollment,
  consumeRegistrationAttempt,
  registerCustomer,
} from "./customer-registration.js";
import { staffTransaction } from "./pilot-fulfilment.js";
import { workers, setShift, readShift } from "./staff-shifts.js";
import { registerEmailAccess } from "./email-access.js";
import { configuredMailer } from "./owner-mail.js";
import {
  queueRemovedProductNotice,
  queueRetailerNotice,
} from "./retailer-mail-outbox.js";
import {
  advanceDemoOrder,
  collectDemoOrder,
  createDemoOrder,
  issueDemoCollectionCode,
  listDemoOrders,
} from "./demo-orders.js";
import {
  checkStaffSession,
  createAuth,
  HttpError,
  isQaNativeCourierRequest,
  isStaffRole,
  membership,
  requireIdentity,
  staffAuthBasePath,
  staffWorkspace,
} from "./identity.js";
import { overviewMetrics } from "./overview-metrics.js";
import { createPayments } from "./payments.js";
import {
  googleAccountOrigin,
  internalRelease,
  catalogueManualReviewRequired,
  catalogueReviewEnabled,
  pilotCheckoutEnabled,
  pilotEnvironmentEnabled,
  pilotStaffInvitationsEnabled,
  qaCheckoutEnabled,
  qaMarketplaceEnabled,
  qaRetailerHandoffEnabled,
  qaCourierHandoffEnabled,
  qaNativeOrigin,
} from "./config.js";
import {
  advancePilotFulfilment,
  listPilotCentres,
  listPilotFulfilment,
  pilotFulfilmentAction,
  pilotFulfilmentQuery,
  pilotFulfilmentRoles,
  readPilotPickupCode,
  savePilotCentre,
} from "./pilot-fulfilment.js";
import {
  pilotPhotoKeys,
  pilotPublicPhoto,
  registerPilotCatalogue,
} from "./pilot-catalogue.js";
import {
  cancelPilotOrder,
  confirmPilotCheckout,
  pilotConfirmation,
  pilotQuoteInput,
  pilotOrders,
  quotePilotCheckout,
} from "./pilot-checkout.js";
import {
  registerPilotRetailer,
  requirePilotRetailer,
} from "./pilot-retailer.js";
import {
  listPilotStudioOrders,
  listStudioOrderHistory,
  studioOrderPage,
  listStudioSales,
  markPilotStudioOrderReady,
} from "./pilot-studio-fulfilment.js";
import {
  insertProvisionedAccount,
  lockProvisioningEmail,
  transactionProvisioningAuth,
} from "./provision-account.js";
import {
  adjustSampleStock,
  listSampleCatalogue,
  renameSampleProduct,
  repriceSampleProduct,
  stockReasons,
} from "./sample-catalogue.js";
import { changeStaffAccess, scopedRoles, staffAccess } from "./staff-access.js";
import {
  issueStaffInvitation,
  redeemStaffInvitation,
  revokeStaffInvitation,
  staffInvitationInput,
  staffRedemptionInput,
} from "./staff-invitations.js";
import { readSystemHealth } from "./system-health.js";
import {
  fxPolicy,
  fxReview,
  getExchangeRate,
  getExchangeSettings,
  previewExchangePolicy,
  readExchangeHealth,
  reviewExchangePublication,
  saveExchangePolicy,
  synchronizeExchangeRate,
} from "./exchange-rates.js";
import { createLocalStorage, maxUploadBytes } from "./storage.js";

const roles = [
  "customer",
  "retailer",
  "pickup_operator",
  "admin",
  "superadmin",
];
const cartItem = z.strictObject({
  variantId: z.uuid(),
  quantity: z.number().int().min(0).max(10),
});
const cartQuantityHeader = z
  .string()
  .regex(/^(?:[0-9]|10)$/)
  .transform(Number)
  .optional();
const checkoutInput = z.strictObject({ key: z.uuid() });
const fulfillment = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("pack") }),
  z.strictObject({ action: z.literal("ready") }),
  z.strictObject({
    action: z.literal("release"),
    code: z.string().regex(/^[0-9A-F]{16}$/),
  }),
]);
const markup = z.strictObject({ minor: z.number().int().min(0).max(1000000) });
const emptyObject = z.strictObject({});
const demoOperatorEmail = "shopsure-demo-collection@example.invalid";
const demoOperatorSite = "d3100000-0000-4000-8000-000000000001";
const displayNameInput = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[^\p{Cc}]+$/u),
});
const registrationInput = displayNameInput.extend({
  email: z.string().trim().max(254).toLowerCase().pipe(z.email()),
  password: z.string().min(12).max(128),
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{43}$/),
});
const googleReturnURL = z
  .string()
  .regex(
    /^(?:shopsure|shopsure-pilotci):\/\/oauth\?returnNonce=[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
const googleReturnFields = {
  provider: z.literal("google"),
  callbackURL: googleReturnURL,
  errorCallbackURL: googleReturnURL,
};
const sameGoogleReturn = ({ callbackURL, errorCallbackURL }) =>
  callbackURL === errorCallbackURL;
const googleLinkInput = z
  .strictObject(googleReturnFields)
  .refine(sameGoogleReturn);
const googleSignInInput = z
  .strictObject({ ...googleReturnFields, requestSignUp: z.literal(false) })
  .refine(sameGoogleReturn);
const handoffStart = z.strictObject({ state: z.uuid() });
const handoffRedeem = z.strictObject({
  state: z.uuid(),
  code: z.string().max(100),
});

function canRenameSampleRetailer(retailer) {
  return (
    /^d3200000-0000-4000-8000-00000000000[1-3]$/.test(retailer.id) &&
    retailer.display_name.startsWith("Sample | ")
  );
}

function validated(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(400, "invalid_input");
  return result.data;
}

async function json(c, schema, fieldErrors) {
  if (
    c.req.header("x-shopsure-request") !== "1" ||
    !/^application\/json(?:\s*;|$)/i.test(c.req.header("content-type") ?? "")
  ) {
    throw new HttpError(415, "json_required");
  }
  const value = await c.req.json().catch(() => null);
  if (!fieldErrors) return validated(schema, value);
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const error = new HttpError(400, "invalid_input");
  error.fieldErrors = Object.fromEntries(
    result.error.issues
      .map(({ path: [field] }) => [field, fieldErrors[field]])
      .filter(([, message]) => typeof message === "string"),
  );
  throw error;
}

export function createApp({
  config,
  pool,
  fetcher,
  ownerMailTransport,
  exchangeFetcher,
  exchangeNow = () => new Date(),
  peerIp = () => "127.0.0.1",
  log = console.log,
}) {
  const app = new Hono();
  const search = createCatalogueSearch(pool);
  const requests = {
    since: new Date().toISOString(),
    total: 0,
    clientErrors: 0,
    serverErrors: 0,
    slow: 0,
  };
  const auth = createAuth(pool, config);
  const staffAuth = createAuth(pool, config, { staff: true });
  const payments = createPayments(pool, config, fetcher);
  const storage = createLocalStorage(config.UPLOAD_ROOT);
  const smallBody = bodyLimit({
    maxSize: 16 * 1024,
    onError: () => {
      throw new HttpError(413, "body_too_large");
    },
  });
  const listingBody = bodyLimit({
    maxSize: 64 * 1024,
    onError: () => {
      throw new HttpError(413, "body_too_large");
    },
  });
  const imageBody = bodyLimit({
    maxSize: maxUploadBytes,
    onError: () => {
      throw new HttpError(413, "body_too_large");
    },
  });
  const storeSettingsBody = bodyLimit({
    maxSize: 64 * 1024,
    onError: () => {
      throw new HttpError(413, "body_too_large");
    },
  });
  const admins = ["admin", "superadmin"];

  function authHeaders(c) {
    const headers = new Headers(c.req.raw.headers);
    headers.set("x-shopsure-peer-ip", peerIp(c) || "127.0.0.1");
    return headers;
  }
  const identity = async (c, allowed) => {
    const actor = await requireIdentity(
      auth,
      pool,
      authHeaders(c),
      allowed,
      explicitMembership,
      protectedStaff,
    );
    if (
      qaHandoff &&
      isStaffRole(actor.role) &&
      !matchesQaStaffSurface(c, actor.role)
    )
      throw new HttpError(403, "access_denied");
    return actor;
  };
  const paymentSandbox =
    config.NODE_ENV === "test" &&
    config.PAYNOW_MODE === "sandbox" &&
    Boolean(fetcher);
  const pilotCheckout = pilotCheckoutEnabled(config);
  const qaCheckout = qaCheckoutEnabled(config);
  const customerCheckout = pilotCheckout || qaCheckout;
  const staffInvitations = pilotStaffInvitationsEnabled(config);
  const internal = internalRelease(config);
  const qaHandoff = qaRetailerHandoffEnabled(config);
  const collectionOnly =
    qaHandoff && config.QA_COLLECTION_ONLY_ENABLED === "true";
  const pilotOperatingPolicy =
    qaHandoff && config.QA_OPERATING_POLICY_ENABLED === "true";
  const protectedStaff = internal || qaHandoff;
  const shifts = config.STAFF_SHIFTS_ENABLED === "true";
  const staffFulfilment = pilotCheckout || qaHandoff;
  // A restored Google session must not regain customer access by default
  // after its explicit membership is removed.
  const explicitMembership =
    internal || staffInvitations || !!config.socialProviders.google;
  const exchangeEnabled = config.EXCHANGE_RATES_ENABLED === "true";
  const holidays = config.RBZ_PUBLIC_HOLIDAYS;
  const exchangeRate = (db = pool, lock) =>
    getExchangeRate(db, exchangeEnabled, exchangeNow, holidays, lock);
  const qaMarketplace = qaMarketplaceEnabled(config);
  const pilotRetailer =
    qaMarketplace ||
    (pilotEnvironmentEnabled(config) &&
      config.PILOT_RETAILER_ENABLED === "true");
  const selfieRequired = config.PILOT_RETAILER_SELFIE_REQUIRED === "true";
  const businessDocuments = config.PILOT_RETAILER_BUSINESS_DOCUMENTS === "true";
  const retailerCommission = config.RETAILER_COMMISSION_ENABLED === "true";
  const retailerEmail = config.RETAILER_EMAIL_UPDATES_ENABLED === "true";
  const pilotCatalogue =
    qaMarketplace ||
    (pilotRetailer && config.PILOT_CATALOGUE_ENABLED === "true");
  const studioStoreSettings =
    pilotCatalogue && config.PILOT_STORE_SETTINGS_ENABLED === "true";
  const studioCover =
    studioStoreSettings && config.PILOT_STUDIO_COVER_ENABLED === "true";
  const studioDetails =
    pilotCatalogue &&
    (qaMarketplace ||
      internal ||
      config.PILOT_CATALOGUE_DETAILS_ENABLED === "true");
  const publicCatalogueCategories =
    studioDetails || config.QA_CATALOGUE_CATEGORIES_ENABLED === "true";
  const premiumEnabled = config.PILOT_PREMIUM_ENABLED === "true";
  const visualSearch = createVisualSearch(pool, config, {
    includeDetails: studioDetails,
  });
  const catalogueReview = pilotCatalogue && catalogueReviewEnabled(config);
  if (
    config.PILOT_TAXONOMY_ENABLED === "true" &&
    (!studioDetails || !catalogueReview)
  )
    throw Error("Taxonomy requires catalogue details and review");
  const customerState = config.PILOT_CUSTOMER_STATE_ENABLED === "true";
  const marketplaceTrends =
    config.TRENDS_ENABLED === "true" &&
    pilotCatalogue &&
    pilotRetailer &&
    customerState;
  const trendsEnabled =
    marketplaceTrends || (qaMarketplace && config.QA_TRENDS_ENABLED === "true");
  const trendsEditor =
    marketplaceTrends ||
    (qaMarketplace && config.QA_TRENDS_EDITOR_ENABLED === "true");
  const customerNotifications =
    qaCheckout || (customerState && pilotCheckout && pilotRetailer);
  const studioFulfilment =
    qaMarketplace ||
    (pilotCheckout &&
      pilotCatalogue &&
      config.PILOT_STUDIO_FULFILMENT_ENABLED === "true");
  const studioOrderHistory =
    studioFulfilment && config.PILOT_STUDIO_ORDER_HISTORY_ENABLED === "true";
  const sandbox = () => {
    // Provider processing is available only to the isolated integration suite.
    if (!paymentSandbox) throw new HttpError(503, "sandbox_unavailable");
  };

  app.use("*", async (c, next) => {
    const requestId = randomUUID();
    const started = performance.now();
    c.set("requestId", requestId);
    c.header("X-Request-ID", requestId);
    await next();
    const elapsedMs = Math.round(performance.now() - started);
    requests.total += 1;
    if (c.res.status >= 500) requests.serverErrors += 1;
    else if (c.res.status >= 400) requests.clientErrors += 1;
    if (elapsedMs >= 1000) requests.slow += 1;
    // Route templates omit URL parameters, tokens and query strings.
    const route = c.req.matchedRoutes.at(-1)?.path ?? "unmatched";
    log(
      JSON.stringify({
        event: "request",
        requestId,
        method: c.req.method,
        route,
        status: c.res.status,
        ...(c.get("failureCode") && { code: c.get("failureCode") }),
        elapsedMs,
      }),
    );
  });
  app.use("*", secureHeaders());
  app.use("/api/*", async (c, next) => {
    c.header("Cache-Control", "private, no-store");
    const origin = c.req.header("origin");
    if (
      origin &&
      origin !== config.BETTER_AUTH_URL &&
      !config.origins.includes(origin)
    ) {
      throw new HttpError(403, "origin_denied");
    }
    return next();
  });
  app.use(
    "/api/*",
    cors({
      origin: (origin) =>
        config.origins.includes(origin) || origin === config.BETTER_AUTH_URL
          ? origin
          : "",
      credentials: true,
      allowHeaders: [
        "Content-Type",
        "X-ShopSure-Request",
        "X-ShopSure-Cart-Quantity",
        "X-Captcha-Response",
      ],
      exposeHeaders: ["X-Request-ID", "Retry-After"],
      allowMethods: ["GET", "POST", "PUT", "OPTIONS"],
    }),
  );
  app.use("/api/*", (c, next) => {
    if (c.req.method === "POST" && c.req.path === "/api/catalogue/image-search")
      return next();
    if (
      studioStoreSettings &&
      c.req.method === "PUT" &&
      c.req.path === "/api/retailer/studio/store"
    )
      return storeSettingsBody(c, next);
    const upload =
      c.req.method === "PUT" &&
      (/^\/api\/admin\/products\/[^/]+\/image$/.test(c.req.path) ||
        (pilotRetailer &&
          /^\/api\/retailer\/application\/(?:document|selfie|business-registration|business-operating)\/[^/]+$/.test(
            c.req.path,
          )) ||
        (studioCover &&
          /^\/api\/retailer\/studio\/store\/cover\/[^/]+$/.test(c.req.path)) ||
        (trendsEditor &&
          /^\/api\/trends\/editor\/outfits\/[^/]+\/photo\/[^/]+$/.test(
            c.req.path,
          )) ||
        (pilotCatalogue &&
          /^\/api\/retailer\/products\/[^/]+\/photo$/.test(c.req.path)) ||
        (studioDetails &&
          /^\/api\/retailer\/products\/[^/]+\/photo\/[^/]+$/.test(c.req.path)));
    if (
      pilotCatalogue &&
      c.req.method === "POST" &&
      c.req.path === "/api/retailer/products"
    )
      return listingBody(c, next);
    return (upload ? imageBody : smallBody)(c, next);
  });

  app.get("/health/live", (c) => c.json({ status: "ok" }));
  app.get("/health/ready", async (c) => {
    try {
      await pool.query("select poll_url from shopsure.orders limit 0");
      await pool.query("select id from shopsure_auth.session limit 0");
      if (catalogueReview)
        await pool.query(
          "select pilot_review_state from shopsure.products limit 0",
        );
      if (shifts)
        await pool.query(
          "select revision,on_shift,changed_at from shopsure.staff_shifts limit 0",
        );
      if (staffInvitations)
        await pool.query("select id from shopsure.staff_invitations limit 0");
      if (studioFulfilment)
        await pool.query(
          "select id,items,ready,closed from shopsure.pilot_studio_orders limit 0",
        );
      if (internal && config.AUTH_ALLOW_SIGNUP === "true")
        await pool.query(
          "select id from shopsure.customer_enrollments limit 0",
        );
      if (customerState) {
        await pool.query(
          "select customer_id from shopsure.customer_wishlist limit 0",
        );
        await pool.query(
          "select delivery_town from shopsure.customer_preferences limit 0",
        );
      }
      if (config.ONBOARDING_DETAILS_ENABLED === "true") {
        await pool.query(
          "select details from shopsure.customer_onboarding_details limit 0",
        );
        await pool.query(
          "select identity_details from shopsure.retailer_applications limit 0",
        );
      }
      if (customerNotifications)
        await pool.query(
          "select audit_id from shopsure.customer_notification_reads limit 0",
        );
      if (qaCheckout) {
        await pool.query(
          "select customer_id from shopsure.pilot_orders limit 0",
        );
        await pool.query("select status from shopsure.pilot_pickups limit 0");
        await pool.query(
          "select shipping_minor from shopsure.pilot_delivery_rates limit 0",
        );
        await pool.query(
          "select pilot_open from shopsure.pickup_sites limit 0",
        );
        await pool.query(
          "select user_id from shopsure.retailer_applications limit 0",
        );
      }
      if (collectionOnly) {
        await pool.query(
          "select revision from shopsure.pilot_collection_tariff where singleton",
        );
        await pool.query(
          "select centre_id from shopsure.pilot_collection_destinations limit 0",
        );
        await pool.query(
          "select distance_m from shopsure.pilot_collection_routes limit 0",
        );
      }
      if (trendsEnabled) {
        await pool.query(`select
          (select product_id from shopsure.customer_wishlist limit 0),
          (select photo_key from shopsure.trends_media limit 0),
          (select product_id from shopsure.trends_product_details limit 0),
          (select customer_id from shopsure.trends_profiles limit 0),
          (select customer_id from shopsure.trends_feedback limit 0),
          (select id from shopsure.trends_outfits limit 0),
          (select outfit_id from shopsure.trends_outfit_items limit 0),
          (select outfit_id from shopsure.trends_saved_outfits limit 0),
          (select product_id from shopsure.trends_offers limit 0)`);
      }
      if (trendsEditor)
        await pool.query(
          "select shopsure.trends_editor_can_manage(retailer_id,fixture_only),revision,archived_at from shopsure.trends_outfits limit 0",
        );
      if (studioOrderHistory)
        await pool.query(
          "select id from shopsure.retailer_studio_order_history limit 0",
        );
      if (studioCover)
        await pool.query(
          "select revision from shopsure.retailer_store_covers limit 0",
        );
      if (studioStoreSettings)
        await pool.query(
          "select revision from shopsure.retailer_store_settings limit 0",
        );
      if (studioDetails) {
        await pool.query(
          "select pilot_category, pilot_description, pilot_details_revision from shopsure.products limit 0",
        );
      } else if (publicCatalogueCategories) {
        await pool.query(
          "select pilot_category from shopsure.products limit 0",
        );
      }
      if (pilotRetailer && selfieRequired)
        await pool.query(
          "select verification_selfie from shopsure.retailer_applications limit 0",
        );
      if (retailerCommission) {
        await pool.query(
          "select commission_override_bps, commission_revision from shopsure.retailers limit 0",
        );
        await pool.query(
          "select commission_bps, commission_minor from shopsure.orders limit 0",
        );
      }
      if (pilotRetailer && businessDocuments) {
        await pool.query(
          "select business_name, business_registration, business_operating_document, evidence_ended_at from shopsure.retailer_applications limit 0",
        );
        await pool.query(
          "select days, revision from shopsure.retailer_evidence_policy limit 0",
        );
      }
      if (pilotRetailer && retailerEmail)
        await pool.query(
          "select id from shopsure.retailer_mail_outbox limit 0",
        );
      if (premiumEnabled) {
        await pool.query(
          "select customer_id from shopsure.premium_entitlements limit 0",
        );
        if (customerCheckout)
          await pool.query(
            "select priority_delivery from shopsure.pilot_pickups limit 0",
          );
      }
      await storage.ready();
      return c.json({ status: "ready" });
    } catch {
      return c.json({ status: "unavailable" }, 503);
    }
  });
  app.get("/payments/return", (c) =>
    c.text("Return to ShopSure and refresh your orders to check your payment."),
  );

  app.post(`${staffAuthBasePath}/sign-in/email`, (c) => {
    if (qaHandoff) staffOrigin(c);
    return staffAuth.handler(
      new Request(c.req.raw, { headers: authHeaders(c) }),
    );
  });

  function matchesQaStaffSurface(c, role) {
    if (isQaNativeCourierRequest(config, role, c.req.raw.headers)) return true;
    if (
      role === "deliverer" ||
      (role === "pickup_operator" && c.req.header("expo-origin"))
    )
      return false;
    return staffWorkspace[role] === staffOrigin(c);
  }

  function staffOrigin(c) {
    const origin = c.req.header("origin");
    if (!origin || !config.origins.includes(origin))
      throw new HttpError(403, "origin_denied");
    const workspace = Object.keys(config.staffOrigins).find(
      (key) => config.staffOrigins[key] === origin,
    );
    if (!workspace) throw new HttpError(403, "origin_denied");
    return workspace;
  }

  app.post("/api/auth/staff/handoff", async (c) => {
    const source = staffOrigin(c);
    const { state } = await json(c, handoffStart);
    const headers = authHeaders(c);
    const actor = await requireIdentity(
      auth,
      pool,
      headers,
      Object.keys(staffWorkspace),
      explicitMembership,
      internal,
    );
    const destination = staffWorkspace[actor.role];
    if (
      source === destination ||
      !config.origins.includes(config.staffOrigins[destination])
    )
      throw new HttpError(403, "handoff_denied");
    headers.set("x-shopsure-handoff-binding", `${destination}.${state}`);
    const { token } = await staffAuth.api.generateOneTimeToken({ headers });
    return c.json({ code: token });
  });

  app.post("/api/auth/staff/handoff/redeem", async (c) => {
    const destination = staffOrigin(c);
    const { state, code } = await json(c, handoffRedeem);
    const prefix = `${destination}.${state}.`;
    if (
      !code.startsWith(prefix) ||
      !/^[\w-]{43}$/.test(code.slice(prefix.length))
    )
      throw new HttpError(400, "invalid_handoff");
    const headers = authHeaders(c);
    headers.delete("content-length");
    const result = await staffAuth.handler(
      new Request(
        new URL(
          `${staffAuthBasePath}/one-time-token/verify`,
          config.BETTER_AUTH_URL,
        ),
        {
          method: "POST",
          headers,
          body: JSON.stringify({ token: code }),
        },
      ),
    );
    if (result.status === 429) {
      const retryAfter = result.headers.get("Retry-After");
      if (retryAfter) c.header("Retry-After", retryAfter);
      throw new HttpError(429, "handoff_limited");
    }
    if (!result.ok) throw new HttpError(400, "invalid_handoff");
    const { user, session } = await result.json();
    const { role } = await membership(pool, user.id, explicitMembership);
    if (staffWorkspace[role] !== destination)
      throw new HttpError(403, "handoff_denied");
    if (protectedStaff)
      await checkStaffSession(pool, { session, user }, role, false);
    for (const cookie of result.headers.getSetCookie())
      c.header("Set-Cookie", cookie, { append: true });
    return c.json({ ok: true });
  });

  if (trendsEnabled)
    registerTrends(app, {
      taxonomy: config.PILOT_TAXONOMY_ENABLED === "true",
      pool,
      identity,
      json,
      validated,
      origin: new URL(config.BETTER_AUTH_URL).origin,
      marketplaceTrends,
      qaMarketplace,
    });
  if (trendsEditor)
    registerTrendsEditor(app, {
      qaMarketplace,
      pool,
      identity,
      json,
      validated,
      marketplaceTrends,
    });

  app.get("/api/auth/registration", async (c) => {
    const operatingPolicy = pilotOperatingPolicy
      ? await readPilotOperatingPolicy(pool)
      : null;
    return c.json({
      ...(shifts && staffInvitations && { staffInvitations: true }),
      enabled: config.AUTH_ALLOW_SIGNUP === "true",
      ...(config.AUTH_EMAIL_OTP_ENABLED === "true" && { emailCode: true }),
      ...(config.ONBOARDING_DETAILS_ENABLED === "true" && {
        contactDetails: true,
      }),
      ...(operatingPolicy && {
        signupLocation: {
          country: operatingPolicy.signup_country,
          cities: operatingPolicy.signup_cities,
        },
      }),
    });
  });
  if (pilotOperatingPolicy)
    registerPilotOperatingPolicy(app, { pool, identity, json, staffOrigin });

  if (config.AUTH_EMAIL_OTP_ENABLED === "true") {
    const mail = configuredMailer(config, ownerMailTransport);
    registerEmailAccess(app, {
      pool,
      config,
      mail,
      peerIp,
      json,
      staffOrigin,
      log,
    });
    app.get("/api/auth/staff/email-recovery", (c) => {
      staffOrigin(c);
      return c.json({ enabled: true });
    });
  }

  app.post("/api/auth/sign-up/email", async (c) => {
    if (config.AUTH_ALLOW_SIGNUP !== "true")
      throw new HttpError(404, "not_found");
    if (!(await consumeRegistrationAttempt(pool, peerIp(c) || "unknown"))) {
      c.header("Retry-After", "60");
      throw new HttpError(429, "registration_limited");
    }
    await registerCustomer(pool, config, await json(c, registrationInput));
    return c.json({ ok: true });
  });

  if (internal && config.AUTH_ALLOW_SIGNUP === "true") {
    app.post("/api/admin/customer-enrollments", async (c) => {
      const actor = await controlActor(c);
      const input = await json(
        c,
        z.strictObject({
          email: registrationInput.shape.email,
          action: z.enum(["issue", "revoke", "recover"]),
        }),
      );
      return c.json(
        await changeCustomerEnrollment(pool, actor.userId, input),
        input.action === "revoke" ? 200 : 201,
      );
    });
  }

  if (staffInvitations) {
    app.get("/api/staff/invitations", (c) => c.json({ enabled: true }));
    app.post("/api/admin/staff-invitations/:id/revoke", async (c) => {
      const workspace = staffOrigin(c);
      const actor = await identity(c, [
        workspace === "control" ? "superadmin" : "admin",
      ]);
      if (qaHandoff && workspace !== "operator")
        throw new HttpError(403, "access_denied");
      const id = validated(z.uuid(), c.req.param("id"));
      return c.json(await revokeStaffInvitation(pool, actor, id));
    });
    app.post("/api/staff/invitations/redeem", async (c) => {
      const origin = c.req.header("origin");
      const nativeOrigin = origin ?? c.req.header("expo-origin");
      const native =
        (nativeOrigin === "shopsure://" || nativeOrigin === qaNativeOrigin) &&
        config.origins.includes(nativeOrigin);
      if (origin !== config.STAFF_OPERATOR_ORIGIN && !native)
        throw new HttpError(403, "access_denied");
      if (
        !(await consumeRegistrationAttempt(
          pool,
          peerIp(c) || "unknown",
          "staff-invitation",
        ))
      ) {
        c.header("Retry-After", "60");
        throw new HttpError(429, "invitation_limited");
      }
      await redeemStaffInvitation(
        pool,
        config,
        await json(c, staffRedemptionInput),
      );
      return c.json({ ok: true });
    });
    app.post("/api/admin/staff-invitations", async (c) => {
      const workspace = staffOrigin(c);
      const actor = await identity(c, [
        workspace === "control" ? "superadmin" : "admin",
      ]);
      const input = await json(c, staffInvitationInput);
      if (
        qaHandoff &&
        (workspace !== "operator" || !workers.includes(input.role))
      )
        throw new HttpError(403, "access_denied");
      const send =
        workers.includes(input.role) &&
        config.AUTH_EMAIL_OTP_ENABLED === "true";
      if (
        send &&
        !(await consumeRegistrationAttempt(
          pool,
          actor.userId,
          "staff-invitation",
        ))
      )
        throw new HttpError(429, "invitation_limited");
      const issued = await issueStaffInvitation(pool, actor.userId, input);
      if (!send) return c.json(issued, 201);
      try {
        await configuredMailer(
          config,
          ownerMailTransport,
        )({
          id: issued.id,
          email: input.email,
          purpose: "invite-" + input.role,
          code: issued.code,
        });
      } catch {
        await pool.query("delete from shopsure.staff_invitations where id=$1", [
          issued.id,
        ]);
        throw new HttpError(503, "invitation_email_unconfirmed");
      }
      return c.json(
        { id: issued.id, expires_at: issued.expires_at, email_accepted: true },
        201,
      );
    });
  }

  const googleOrigin = googleAccountOrigin(config);
  async function googleLinkCustomer(c) {
    if (!googleOrigin) throw new HttpError(404, "not_found");
    if (
      (c.req.header("origin") ?? c.req.header("expo-origin")) !== googleOrigin
    )
      throw new HttpError(403, "origin_denied");
    return identity(c, ["customer"]);
  }

  app.get("/api/auth/google-link", async (c) => {
    const { userId } = await googleLinkCustomer(c);
    const { rowCount } = await pool.query(
      `select 1 from shopsure_auth.account
       where "userId" = $1 and "providerId" = 'google' limit 1`,
      [userId],
    );
    return c.json({ linked: rowCount === 1 });
  });

  app.post("/api/auth/link-social", async (c) => {
    await googleLinkCustomer(c);
    if (
      c.req.header("x-shopsure-request") !== "1" ||
      !/^application\/json(?:\s*;|$)/i.test(c.req.header("content-type") ?? "")
    )
      throw new HttpError(415, "json_required");
    const body = await c.req.raw
      .clone()
      .json()
      .catch(() => null);
    validated(
      googleLinkInput.refine(({ callbackURL }) =>
        callbackURL.startsWith(googleOrigin),
      ),
      body,
    );
    // Better Auth owns the sensitive session check, state and code exchange.
    return auth.handler(new Request(c.req.raw, { headers: authHeaders(c) }));
  });

  app.on(["GET", "POST"], "/api/auth/*", async (c) => {
    // Only the supported interactive auth endpoints are public.
    const endpoint = c.req.path.slice("/api/auth/".length);
    const allowed =
      c.req.method === "GET" ? ["get-session"] : ["sign-in/email", "sign-out"];
    const providers = Object.keys(config.socialProviders);
    if (providers.length) {
      if (c.req.method === "POST") allowed.push("sign-in/social");
      if (c.req.method === "GET")
        allowed.push(...providers.map((provider) => `callback/${provider}`));
    }
    if (
      c.req.method === "GET" &&
      endpoint === "expo-authorization-proxy" &&
      config.socialProviders.google
    ) {
      const query = new URL(c.req.url).searchParams;
      const targets = query.getAll("authorizationURL");
      const target = targets.length === 1 ? URL.parse(targets[0]) : null;
      const clientIds = target?.searchParams.getAll("client_id");
      const callbacks = target?.searchParams.getAll("redirect_uri");
      if (
        !target ||
        query.getAll("oauthState").length > 1 ||
        target.origin !== "https://accounts.google.com" ||
        target.pathname !== "/o/oauth2/v2/auth" ||
        target.username ||
        target.password ||
        target.hash ||
        clientIds.length !== 1 ||
        clientIds[0] !== config.socialProviders.google.clientId ||
        callbacks.length !== 1 ||
        callbacks[0] !== config.BETTER_AUTH_URL + "/api/auth/callback/google"
      )
        throw new HttpError(400, "invalid_input");
      c.header("Cache-Control", "no-store");
      c.header("Referrer-Policy", "no-referrer");
      allowed.push(endpoint);
    }
    if (!allowed.includes(endpoint)) throw new HttpError(404, "not_found");
    if (googleOrigin && endpoint === "sign-in/social") {
      if (
        (c.req.header("origin") ?? c.req.header("expo-origin")) !== googleOrigin
      )
        throw new HttpError(403, "origin_denied");
      if (
        !/^application\/json(?:\s*;|$)/i.test(
          c.req.header("content-type") ?? "",
        )
      )
        throw new HttpError(415, "json_required");
      const body = await c.req.raw
        .clone()
        .json()
        .catch(() => null);
      validated(
        googleSignInInput.refine(({ callbackURL }) =>
          callbackURL.startsWith(googleOrigin),
        ),
        body,
      );
    }
    if (protectedStaff && endpoint === "get-session") {
      const headers = authHeaders(c);
      const current = await auth.api.getSession({
        headers,
        query: { disableRefresh: true },
      });
      if (current) {
        const { role } = await membership(pool, current.user.id, true);
        if (isStaffRole(role)) {
          try {
            if (qaHandoff && !matchesQaStaffSurface(c, role))
              return c.json(null);
            await checkStaffSession(pool, current, role, false);
          } catch (error) {
            if (error instanceof HttpError && error.status === 401)
              return c.json(null);
            throw error;
          }
          return auth.api.getSession({
            headers,
            query: { disableRefresh: true },
            asResponse: true,
          });
        }
      }
    }
    if (protectedStaff && endpoint === "sign-in/email") {
      const body = await c.req.raw
        .clone()
        .json()
        .catch(() => null);
      const email = registrationInput.shape.email.safeParse(body?.email);
      if (!email.success) throw new HttpError(400, "invalid_input");
      return transaction(pool, async (db) => {
        await lockProvisioningEmail(db, email.data);
        return transactionProvisioningAuth(db, config).handler(
          new Request(c.req.raw, { headers: authHeaders(c) }),
        );
      });
    }
    // Staff cookies use the staff instance's exact browser-origin policy.
    if (
      qaHandoff &&
      endpoint === "sign-out" &&
      c.req.header("origin") === config.staffOrigins.operator
    ) {
      const url = new URL(c.req.url);
      url.pathname = `${staffAuthBasePath}/sign-out`;
      return staffAuth.handler(
        new Request(url, {
          method: c.req.method,
          headers: authHeaders(c),
        }),
      );
    }
    // Forward the existing body without attempting to consume it.
    return auth.handler(new Request(c.req.raw, { headers: authHeaders(c) }));
  });

  app.get("/api/catalogue", async (c) => {
    const options = validated(
      z.object({
        limit: z.coerce.number().int().min(1).max(100).optional(),
        after: z.uuid().optional(),
        query: z.string().max(80).trim().optional(),
        category: (config.PILOT_TAXONOMY_ENABLED === "true"
          ? z.string().min(2).max(48)
          : z.enum(listingCategories)
        ).optional(),
      }),
      c.req.query(),
    );
    if (options.category && !publicCatalogueCategories)
      throw new HttpError(404, "category_unavailable");
    if (options.query) {
      return c.body(await search.read(options), 200, {
        "Content-Type": "application/json; charset=UTF-8",
      });
    }
    return c.json(
      await search.readCatalogue({
        ...options,
        includeCategory: publicCatalogueCategories,
      }),
    );
  });

  app.get("/api/catalogue/categories", async (c) => {
    if (!publicCatalogueCategories)
      throw new HttpError(404, "category_unavailable");
    const rows = await search.readCatalogue({ categoriesOnly: true });
    const active = new Set(rows.map(({ pilot_category }) => pilot_category));
    return c.json(
      config.PILOT_TAXONOMY_ENABLED === "true"
        ? [...active]
        : listingCategories.filter((category) => active.has(category)),
    );
  });
  app.get("/api/account/plan", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const { userId } = await identity(c, ["customer", "retailer"]);
    const premium = premiumEnabled && (await customerHasPremium(pool, userId));
    return c.json({
      tier: premium ? "premium" : "free",
      image_search: premium && Boolean(config.VISUAL_EMBEDDER_URL),
    });
  });
  app.post(
    "/api/catalogue/image-search",
    async (c, next) => {
      c.header("Cache-Control", "no-store");
      const actor = await identity(c, ["customer", "retailer"]);
      if (!premiumEnabled || !(await customerHasPremium(pool, actor.userId)))
        throw new HttpError(403, "premium_required");
      if (!config.VISUAL_EMBEDDER_URL)
        throw new HttpError(503, "visual_search_unavailable");
      if (c.req.header("x-shopsure-request") !== "1")
        throw new HttpError(403, "request_denied");
      if (c.req.header("content-type") !== "image/jpeg")
        throw new HttpError(415, "unsupported_image");
      c.set("visualSearchActor", actor.userId);
      return next();
    },
    bodyLimit({
      maxSize: maxQueryPhotoBytes,
      onError: () => {
        throw new HttpError(413, "body_too_large");
      },
    }),
    async (c) => {
      const image = await c.req.arrayBuffer();
      const bytes = new Uint8Array(image);
      if (bytes[0] !== 0xff || bytes[1] !== 0xd8)
        throw new HttpError(422, "invalid_search_photo");
      return c.json(
        await visualSearch(c.get("visualSearchActor"), image, c.req.raw.signal),
      );
    },
  );
  app.get("/api/catalogue/:id", async (c) => {
    const id = validated(z.uuid(), c.req.param("id"));
    const [listing] = await search.readCatalogue({
      id,
      limit: 1,
      includeDetails: studioDetails,
    });
    if (!listing) throw new HttpError(404, "product_not_found");
    if (pilotCatalogue) {
      const { rows } = await pilotPhotoKeys(pool, id, true);
      if (rows.length)
        return c.json({ ...listing, photo_keys: rows.map(({ key }) => key) });
    }
    if (qaMarketplace && listing.image_key) {
      const { rows } = await pool.query(
        `select v.key from shopsure.qa_catalogue_views v
         join shopsure.products p on p.id=v.product_id
         where p.id=$1 and p.active and not p.pilot_catalogue
           and v.cover=p.image_key and v.cover=$2 order by v.position`,
        [id, listing.image_key],
      );
      if (rows.length === 2)
        return c.json({
          ...listing,
          photo_keys: [listing.image_key, ...rows.map(({ key }) => key)],
        });
    }
    return c.json(listing);
  });
  app.get("/api/me", async (c) => {
    const actor = await identity(
      c,
      pilotCheckout || qaCourierHandoffEnabled(config)
        ? [...roles, "deliverer"]
        : roles,
    );
    c.header("Cache-Control", "private, no-store");
    return c.json({
      role: actor.role,
      ...(config.INVESTOR_DEMO_ENABLED === "true" &&
        (admins.includes(actor.role) || actor.role === "pickup_operator") && {
          isolated_staff_fixtures: true,
        }),
      ...(exchangeEnabled &&
        actor.role === "superadmin" && { exchange_rates: true }),
      ...(((customerCheckout && actor.role === "customer") ||
        (staffFulfilment && pilotFulfilmentRoles.includes(actor.role))) && {
        pilot_fulfilment: true,
      }),
      ...(staffFulfilment &&
        admins.includes(actor.role) && {
          pilot_fulfilment_search: true,
        }),
      ...(staffInvitations &&
        actor.role === "superadmin" && { staff_invitations: true }),
      ...(staffInvitations &&
        actor.role === "admin" && { operations_staff_invitations: true }),
      ...(actor.role === "customer" && { profile_edit: true }),
      ...(customerState &&
        actor.role === "customer" && {
          wishlist: true,
          delivery_preferences: true,
        }),
      ...(customerNotifications &&
        actor.role === "customer" && { notifications: true }),
      ...(customerCheckout &&
        actor.role === "customer" && { pilot_checkout: true }),
      ...(pilotRetailer &&
        (actor.role === "customer" || admins.includes(actor.role)) && {
          pilot_retailer: true,
          ...(businessDocuments &&
            admins.includes(actor.role) && { retailer_evidence: true }),
        }),
      ...(studioStoreSettings &&
        (actor.role === "customer" || actor.role === "retailer") && {
          studio_store_settings: true,
        }),
      ...(studioFulfilment &&
        (actor.role === "customer" || actor.role === "retailer") && {
          pilot_studio_fulfilment: true,
          ...(studioOrderHistory && { studio_order_history: true }),
        }),
      ...(pilotCatalogue &&
        studioDetails &&
        catalogueReview &&
        config.PILOT_TAXONOMY_ENABLED === "true" && { pilot_taxonomy: true }),
      ...(pilotCatalogue &&
        admins.includes(actor.role) && { pilot_catalogue: true }),
      ...(trendsEditor &&
        !marketplaceTrends &&
        admins.includes(actor.role) && { trends_outfit_editor: true }),
      ...(pilotOperatingPolicy &&
        actor.role === "admin" && { pilot_operating_policy: true }),
      ...(collectionOnly &&
        actor.role === "admin" && { pilot_collection_rates: true }),
      ...(studioDetails &&
        actor.role === "customer" && { pilot_catalogue_details: true }),
    });
  });
  if (customerState) {
    registerCustomerWishlist(app, { pool, identity, json, validated });
    registerCustomerPreferences(app, { pool, identity, json });
  }
  if (customerNotifications)
    registerCustomerNotifications(app, { pool, identity, json, validated });
  app.post("/api/account/profile", async (c) => {
    const headers = authHeaders(c);
    await requireIdentity(
      auth,
      pool,
      headers,
      ["customer"],
      explicitMembership,
      internal,
    );
    const { name } = await json(c, displayNameInput);
    await auth.api.updateUser({ headers, body: { name } });
    return c.json({ name });
  });
  if (pilotRetailer) {
    registerPilotRetailer(app, {
      pool,
      identity,
      json,
      validated,
      invalidate: search.invalidate,
      catalogueReview,
      selfieRequired,
      businessDocuments,
      businessDocumentsRequired:
        businessDocuments &&
        config.PILOT_RETAILER_REQUIRE_BUSINESS_DOCUMENTS === "true",
      studioFulfilment,
      syntheticOnly: qaMarketplace,
      onboardingSecret:
        config.ONBOARDING_DETAILS_ENABLED === "true"
          ? config.BETTER_AUTH_SECRET
          : undefined,
      retailerEmailAccess:
        config.ONBOARDING_DETAILS_ENABLED === "true" &&
        config.AUTH_EMAIL_OTP_ENABLED === "true"
          ? {
              config,
              mail: configuredMailer(config, ownerMailTransport),
              log,
            }
          : undefined,
      queueNotice: retailerEmail
        ? (db, event) => queueRetailerNotice(db, config, event)
        : undefined,
    });
    app.get("/api/retailer/studio/access", async (c) => {
      const actor = await identity(c, ["customer", "retailer"]);
      return c.json({
        retailer_id: await requirePilotRetailer(pool, actor),
        ...(pilotCatalogue && { catalogue: true }),
        ...(studioFulfilment && { orders: true }),
        ...(trendsEditor && { trends_outfit_editor: true }),
      });
    });
    app.get("/api/retailer/studio/sales", async (c) => {
      c.header("Cache-Control", "private, no-store");
      const actor = await identity(c, ["customer", "retailer"]);
      const days = validated(z.enum(["7", "30"]), c.req.query("days") ?? "7");
      return c.json(
        await listStudioSales(pool, actor, Number(days), retailerCommission),
      );
    });
  }
  if (studioStoreSettings)
    registerPilotStoreSettings(app, {
      pool,
      identity,
      json,
      validated,
      coverEnabled: studioCover,
    });
  if (studioOrderHistory) {
    app.get("/api/retailer/studio/orders/page", async (c) => {
      c.header("Cache-Control", "private, no-store");
      const actor = await identity(c, ["customer", "retailer"]);
      return c.json(
        await listStudioOrderHistory(
          pool,
          actor,
          validated(studioOrderPage, c.req.query()),
        ),
      );
    });
  }
  if (studioFulfilment) {
    app.get("/api/retailer/studio/orders", async (c) => {
      c.header("Cache-Control", "private, no-store");
      const actor = await identity(c, ["customer", "retailer"]);
      return c.json({ orders: await listPilotStudioOrders(pool, actor) });
    });
    app.post("/api/retailer/studio/orders/:id/readiness", async (c) => {
      c.header("Cache-Control", "private, no-store");
      const actor = await identity(c, ["customer", "retailer"]);
      const id = validated(z.uuid(), c.req.param("id"));
      await json(c, emptyObject);
      return c.json(await markPilotStudioOrderReady(pool, actor, id));
    });
  }
  if (pilotCatalogue) {
    registerPilotCatalogue(app, {
      taxonomy:
        studioDetails &&
        catalogueReview &&
        config.PILOT_TAXONOMY_ENABLED === "true",
      trendsEnabled,
      studioDetails,
      catalogueReview,
      productLimit: config.PILOT_STUDIO_PRODUCT_LIMIT,
      manualReview: catalogueManualReviewRequired(config),
      readManualReview: pilotOperatingPolicy
        ? async (db, lock) =>
            (await readPilotOperatingPolicy(db, lock)).manual_product_review
        : undefined,
      notifyProductRemoval:
        pilotOperatingPolicy && retailerEmail
          ? (db, retailerId, reviewerId) =>
              queueRemovedProductNotice(db, config, retailerId, reviewerId)
          : undefined,
      pool,
      identity,
      json,
      validated,
      invalidate: search.invalidate,
    });
  }

  async function staffAccount(c) {
    const workspace = staffOrigin(c);
    const headers = authHeaders(c);
    const current = await auth.api.getSession({
      headers,
      ...(protectedStaff && { query: { disableRefresh: true } }),
    });
    if (!current) throw new HttpError(401, "authentication_required");
    const { role } = await membership(
      pool,
      current.user.id,
      explicitMembership,
    );
    if (staffWorkspace[role] !== workspace)
      throw new HttpError(403, "access_denied");
    if (protectedStaff) await checkStaffSession(pool, current, role);
    return { current, role, headers };
  }

  app.get("/api/staff/account", async (c) => {
    const { current, role } = await staffAccount(c);
    return c.json({
      name: current.user.name,
      email: current.user.email,
      role,
      session: {
        startedAt: current.session.createdAt,
        expiresAt: current.session.expiresAt,
      },
    });
  });
  app.post("/api/staff/account", async (c) => {
    const { headers } = await staffAccount(c);
    const { name } = await json(c, displayNameInput);
    const workspaceAuth = protectedStaff ? staffAuth : auth;
    await workspaceAuth.api.updateUser({ headers, body: { name } });
    return c.json({ name });
  });
  app.post("/api/staff/account/sign-out-others", async (c) => {
    const { headers } = await staffAccount(c);
    await json(c, emptyObject);
    const workspaceAuth = protectedStaff ? staffAuth : auth;
    await workspaceAuth.api.revokeOtherSessions({ headers });
    return c.json({ ok: true });
  });

  app.get("/api/cart", async (c) => {
    const actor = await identity(c, ["customer"]);
    return c.json(await cart(pool, actor.userId));
  });
  app.put("/api/cart", async (c) => {
    const actor = await identity(c, ["customer"]);
    const change = await json(c, cartItem);
    const expectedQuantity = validated(
      cartQuantityHeader,
      c.req.header("X-ShopSure-Cart-Quantity"),
    );
    await updateCart(pool, actor.userId, { ...change, expectedQuantity });
    return c.json(await cart(pool, actor.userId));
  });
  app.get("/api/checkout/preview", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await identity(c, ["customer"]);
    validated(emptyObject, c.req.query());
    return c.json(
      await checkoutPreview(
        pool,
        actor.userId,
        studioFulfilment,
        collectionOnly,
      ),
    );
  });
  if (staffFulfilment) {
    const centreState = displayNameInput.extend({ active: z.boolean() });
    app.get("/api/pilot/centres", async (c) => {
      await identity(c, admins);
      return c.json({ centres: await listPilotCentres(pool) });
    });
    app.post("/api/pilot/centres", async (c) => {
      const actor = await identity(c, admins);
      const input = await json(c, displayNameInput.extend({ key: z.uuid() }));
      const { created, ...centre } = await savePilotCentre(
        pool,
        actor,
        input.name,
        null,
        input,
      );
      return c.json(centre, created ? 201 : 200);
    });
    app.post("/api/pilot/centres/:id", async (c) => {
      const actor = await identity(c, admins);
      const id = validated(z.uuid(), c.req.param("id"));
      const input = await json(
        c,
        centreState.extend({ expected: centreState }),
      );
      return c.json(await savePilotCentre(pool, actor, input.name, id, input));
    });
    if (shifts)
      app.post("/api/pilot/shift", async (c) => {
        const actor = await identity(c, workers);
        const input = await json(
          c,
          z.strictObject({
            on_shift: z.boolean(),
            revision: z.uuid().nullable(),
          }),
        );
        return c.json(
          await staffTransaction(pool, actor, (db) =>
            setShift(db, actor, input),
          ),
        );
      });
    app.get("/api/pilot/fulfilment", async (c) => {
      const actor = await identity(c, pilotFulfilmentRoles);
      const query = c.req.query();
      if (Object.values(c.req.queries()).some((values) => values.length !== 1))
        throw new HttpError(400, "invalid_input");
      const filters = Object.keys(query).length
        ? validated(pilotFulfilmentQuery, query)
        : undefined;
      return c.json(
        await listPilotFulfilment(
          pool,
          actor,
          filters,
          studioFulfilment,
          premiumEnabled,
          shifts,
        ),
      );
    });
    app.post("/api/pilot/fulfilment/:id", async (c) => {
      const actor = await identity(c, pilotFulfilmentRoles);
      const id = validated(z.uuid(), c.req.param("id"));
      const input = await json(c, pilotFulfilmentAction);
      return c.json(
        await advancePilotFulfilment(
          pool,
          config.BETTER_AUTH_SECRET,
          actor,
          id,
          input,
          studioFulfilment,
          shifts,
        ),
      );
    });
  }
  if (customerCheckout) {
    if (collectionOnly) {
      registerPilotCollectionRates(app, {
        pool,
        identity,
        json,
        validated,
        staffOrigin,
      });
      const optionsQuery = z.strictObject({
        city: z.string().trim().min(1).max(80).optional(),
        checkout_group: z.uuid().optional(),
      });
      app.get("/api/checkout/pilot/collection-options", async (c) => {
        c.header("Cache-Control", "private, no-store");
        const actor = await identity(c, ["customer"]);
        if (
          Object.values(c.req.queries()).some((values) => values.length !== 1)
        )
          throw new HttpError(400, "invalid_input");
        const { city, checkout_group } = validated(optionsQuery, c.req.query());
        return c.json(
          await customerTransaction(pool, actor.userId, async (db) => {
            const { origins } = await readCheckoutCart(
              db,
              actor.userId,
              false,
              checkout_group,
              studioFulfilment,
            );
            let cities, centres;
            for (const origin of origins) {
              const served = await listPilotCollectionCities(db, origin);
              const routes = city
                ? await listPilotCollectionOptions(db, origin, city)
                : [];
              cities = cities
                ? cities.filter((name) =>
                    served.some(
                      (other) => other.toLowerCase() === name.toLowerCase(),
                    ),
                  )
                : served;
              const byId = new Map(routes.map((route) => [route.id, route]));
              centres = centres
                ? centres.flatMap((centre) => {
                    const leg = byId.get(centre.id);
                    return leg
                      ? [
                          {
                            ...centre,
                            shipping_minor:
                              centre.shipping_minor + leg.shipping_minor,
                            distance_m: null,
                          },
                        ]
                      : [];
                  })
                : routes;
            }
            return { cities, centres };
          }),
        );
      });
    }
    app.get("/api/pilot/fulfilment/:id/code", async (c) => {
      const actor = await identity(c, ["customer"]);
      const id = validated(z.uuid(), c.req.param("id"));
      return c.json(
        await readPilotPickupCode(
          pool,
          config.BETTER_AUTH_SECRET,
          actor.userId,
          id,
        ),
      );
    });
    app.post("/api/checkout/pilot/quote", async (c) => {
      c.header("Cache-Control", "private, no-store");
      const actor = await identity(c, ["customer"]);
      return c.json(
        await quotePilotCheckout(
          pool,
          config.BETTER_AUTH_SECRET,
          actor.userId,
          await json(c, pilotQuoteInput),
          exchangeRate,
          collectionOnly,
          studioFulfilment,
        ),
      );
    });
    app.post("/api/checkout/pilot/confirm", async (c) => {
      c.header("Cache-Control", "private, no-store");
      const actor = await identity(c, ["customer"]);
      const { order, created } = await confirmPilotCheckout(
        pool,
        config.BETTER_AUTH_SECRET,
        actor.userId,
        await json(c, pilotConfirmation),
        exchangeRate,
        exchangeEnabled,
        studioFulfilment,
        premiumEnabled,
        collectionOnly,
      );
      if (created) search.invalidate();
      return c.json(order, created ? 201 : 200);
    });
    app.post("/api/orders/:id/pilot-cancel", async (c) => {
      const actor = await identity(c, ["customer"]);
      const id = validated(z.uuid(), c.req.param("id"));
      await json(c, emptyObject);
      const order = await cancelPilotOrder(pool, actor.userId, id);
      search.invalidate();
      return c.json(order);
    });
  }
  app.post("/api/checkout", async (c) => {
    sandbox();
    const actor = await identity(c, ["customer"]);
    const { key } = await json(c, checkoutInput);
    const { order, created } = await checkout(pool, actor.userId, key);
    if (!created && order.status === "awaiting_payment" && !order.payment_url) {
      throw new HttpError(503, "payment_initiation_unconfirmed");
    }
    return c.json(
      created ? await payments.initiate(order) : order,
      created ? 201 : 200,
    );
  });
  app.post("/api/payments/paynow/callback", async (c) => {
    sandbox();
    if (
      !/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(
        c.req.header("content-type") ?? "",
      )
    ) {
      throw new HttpError(415, "invalid_callback_type");
    }
    await payments.callback(await c.req.text());
    return c.body(null, 204);
  });
  app.get("/api/orders", async (c) => {
    const actor = await identity(c, [
      "customer",
      "retailer",
      "pickup_operator",
      ...admins,
    ]);
    c.header("Cache-Control", "private, no-store");
    if (customerCheckout && actor.role === "customer") {
      const [regular, pilot] = await Promise.all([
        listOrders(pool, actor, paymentSandbox),
        pilotOrders(pool, actor.userId),
      ]);
      return c.json(
        [...regular, ...pilot]
          .sort(
            (a, b) => b.created_at - a.created_at || b.id.localeCompare(a.id),
          )
          .slice(0, 100),
      );
    }
    if (shifts && actor.role === "pickup_operator")
      return c.json(
        await staffTransaction(pool, actor, async (db) => {
          if (!(await readShift(db, actor.userId)).on_shift) return [];
          return listOrders(db, actor, paymentSandbox);
        }),
      );
    return c.json(await listOrders(pool, actor, paymentSandbox));
  });
  app.get("/api/orders/:id", async (c) => {
    const actor = await identity(c, ["customer"]);
    const id = validated(z.uuid(), c.req.param("id"));
    c.header("Cache-Control", "private, no-store");
    if (customerCheckout) {
      const [order] = await pilotOrders(pool, actor.userId, id);
      if (order) return c.json(order);
    }
    return c.json(await getCustomerOrder(pool, actor.userId, id));
  });
  app.post("/api/orders/:id/payment", async (c) => {
    sandbox();
    const actor = await identity(c, ["customer"]);
    const id = validated(z.uuid(), c.req.param("id"));
    await json(c, emptyObject);
    return c.json(await payments.reconcile(id, actor.userId));
  });
  app.get("/api/orders/:id/pickup", async (c) => {
    const actor = await identity(c, ["customer"]);
    const id = validated(z.uuid(), c.req.param("id"));
    const { rowCount } = await pool.query(
      `select 1 from shopsure.orders
      where id=$1 and customer_id=$2 and status='ready_for_pickup'`,
      [id, actor.userId],
    );
    if (!rowCount) throw new HttpError(404, "pickup_unavailable");
    return c.json({ code: pickupCode(config.BETTER_AUTH_SECRET, id) });
  });
  app.post("/api/orders/:id/fulfillment", async (c) => {
    const actor = await identity(c, ["retailer", "pickup_operator"]);
    const id = validated(z.uuid(), c.req.param("id"));
    const { action, code } = await json(c, fulfillment);
    return c.json(
      await fulfill(
        pool,
        actor,
        id,
        action,
        code,
        config.BETTER_AUTH_SECRET,
        shifts ? readShift : null,
      ),
    );
  });
  app.get("/api/admin/audit", async (c) => {
    await identity(c, admins);
    c.header("Cache-Control", "private, no-store");
    const { before, actor, subject, action, since, limit } = validated(
      z.strictObject({
        before: z
          .string()
          .regex(/^[1-9]\d{0,18}$/)
          .refine(
            (value) => value.length < 19 || value <= "9223372036854775807",
          )
          .optional(),
        actor: z
          .string()
          .trim()
          .min(1)
          .max(128)
          .regex(/^[^\p{Cc}]+$/u)
          .optional(),
        subject: z
          .string()
          .trim()
          .min(1)
          .max(128)
          .regex(/^[^\p{Cc}]+$/u)
          .optional(),
        action: z
          .string()
          .regex(/^[a-z][a-z0-9_]{0,79}$/)
          .optional(),
        since: z.iso.datetime({ offset: true }).optional(),
        limit: z.coerce.number().int().min(1).max(100).default(100),
      }),
      c.req.query(),
    );
    const { rows } = await pool.query(
      `select id,actor_id,action,subject_id,occurred_at from shopsure.audit
      where ($1::bigint is null or id < $1)
        and ($2::text is null or actor_id = $2)
        and ($3::text is null or subject_id = $3)
        and ($4::text is null or action = $4)
        and ($5::timestamptz is null or occurred_at >= $5)
      order by id desc limit $6`,
      [before, actor, subject, action, since, limit],
    );
    return c.json(rows);
  });
  app.get("/api/admin/system-health", async (c) => {
    await identity(c, ["superadmin"]);
    return c.json(
      await readSystemHealth({
        pool,
        storage,
        revision: config.APP_REVISION,
        requests,
        search: search.metrics(),
        ...(exchangeEnabled && {
          exchangeRates: () => readExchangeHealth(pool, exchangeRate),
        }),
      }),
    );
  });
  app.get("/api/admin/overview", async (c) => {
    await identity(c, admins);
    return c.json(await overviewMetrics(pool));
  });
  if (retailerCommission)
    registerRetailerCommissionRead(app, { pool, identity, validated });
  app.get("/api/admin/retailers", async (c) => {
    await identity(c, admins);
    const search = validated(
      z.string().trim().max(100),
      c.req.query("q") ?? "",
    );
    const { rows } = await pool.query(
      `select retailer.id, retailer.display_name, site.name as pickup_site
        ${retailerCommission ? ", retailer.commission_override_bps, retailer.commission_revision" : ""}
       from shopsure.retailers retailer
       left join shopsure.pickup_sites site on site.id=retailer.pickup_site_id
       where $1='' or strpos(lower(retailer.display_name),lower($1))>0
       order by retailer.display_name, retailer.id limit 100`,
      [search],
    );
    return c.json(
      rows.map((retailer) => ({
        ...retailer,
        name_editable: canRenameSampleRetailer(retailer),
        ...(studioStoreSettings && { store_settings: true }),
      })),
    );
  });
  if (retailerCommission)
    app.post("/api/admin/retailers/:id/commission", async (c) => {
      const actor = await identity(c, admins);
      const id = validated(z.uuid(), c.req.param("id"));
      const input = await json(
        c,
        z.strictObject({
          commission_override_bps: z
            .number()
            .int()
            .min(0)
            .max(10000)
            .nullable(),
          revision: z.uuid(),
        }),
      );
      return transaction(pool, async (db) => {
        const staff = await db.query(
          "select 1 from shopsure.memberships where user_id=$1 and role=$2 for share",
          [actor.userId, actor.role],
        );
        if (!staff.rowCount) throw new HttpError(403, "access_denied");
        const {
          rows: [policy],
        } = await db.query(
          `update shopsure.retailers set commission_override_bps=$2, commission_revision=$3
           where id=$1 and commission_revision=$4
           returning commission_override_bps, commission_revision`,
          [id, input.commission_override_bps, randomUUID(), input.revision],
        );
        if (!policy) throw new HttpError(409, "retailer_commission_changed");
        await audit(db, actor.userId, "retailer_commission_changed", id);
        return c.json(policy);
      });
    });
  app.post("/api/admin/retailers/:id/name", async (c) => {
    const actor = await identity(c, admins);
    const id = validated(z.uuid(), c.req.param("id"));
    const { name, expectedName } = await json(
      c,
      z.strictObject({
        name: z
          .string()
          .trim()
          .min(1)
          .max(72)
          .refine((value) => !/[\r\n\t|]/.test(value)),
        expectedName: z.string().min(1).max(81),
      }),
      {
        name: "Enter 1 to 72 characters without vertical bars, tabs or line breaks.",
        expectedName: "Check the current retailer name before saving.",
      },
    );
    const displayName = `Sample | ${name}`;
    return transaction(pool, async (db) => {
      const {
        rows: [retailer],
      } = await db.query(
        "select id,display_name from shopsure.retailers where id=$1 for update",
        [id],
      );
      if (!retailer || !canRenameSampleRetailer(retailer))
        throw new HttpError(404, "sample_retailer_not_found");
      if (retailer.display_name === displayName)
        return c.json({ id, display_name: displayName });
      if (retailer.display_name !== expectedName)
        throw new HttpError(409, "retailer_name_changed");
      await db.query(
        "update shopsure.retailers set display_name=$2 where id=$1",
        [id, displayName],
      );
      await audit(db, actor.userId, "sample_retailer_renamed", id);
      return c.json({ id, display_name: displayName });
    });
  });
  app.get("/api/admin/pickup-sites", async (c) => {
    await identity(c, admins);
    const { rows } = await pool.query(
      `select id,name from shopsure.pickup_sites s
       where coalesce((to_jsonb(s)->>'pilot_open')::boolean,true) order by name,id limit 100`,
    );
    return c.json(rows);
  });
  app.get("/api/admin/sample-catalogue", async (c) => {
    await identity(c, admins);
    return c.json(await listSampleCatalogue(pool));
  });
  app.post("/api/admin/sample-catalogue/:id/name", async (c) => {
    const actor = await identity(c, admins);
    const id = validated(z.uuid(), c.req.param("id"));
    const input = await json(
      c,
      z.strictObject({
        name: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .regex(/^[^\p{Cc}]+$/u),
        expectedName: z.string().min(1).max(89),
      }),
      {
        name: "Enter 1 to 80 characters without control characters.",
        expectedName: "Reload the product before saving.",
      },
    );
    return c.json(await renameSampleProduct(pool, actor.userId, id, input));
  });
  app.post("/api/admin/sample-catalogue/:id/base-price", async (c) => {
    const actor = await identity(c, admins);
    const id = validated(z.uuid(), c.req.param("id"));
    const minor = z.number().int().min(1).max(1_000_000);
    const input = await json(
      c,
      z.strictObject({ baseMinor: minor, expectedBaseMinor: minor }),
    );
    return c.json(await repriceSampleProduct(pool, actor.userId, id, input));
  });
  app.post(
    "/api/admin/sample-catalogue/:id/variants/:variantId/stock",
    async (c) => {
      const actor = await identity(c, admins);
      const productId = validated(z.uuid(), c.req.param("id"));
      const variantId = validated(z.uuid(), c.req.param("variantId"));
      const input = await json(
        c,
        z.strictObject({
          stock: z.number().int().min(0).max(2_147_483_647),
          expectedVersion: z.string().regex(/^\d{1,10}$/),
          reason: z.enum(stockReasons),
        }),
        {
          stock: "Enter a whole number from 0 to 2,147,483,647.",
          expectedVersion: "Check current stock before saving.",
          reason: "Select a reason for the adjustment.",
        },
      );
      return c.json(
        await adjustSampleStock(
          pool,
          actor.userId,
          productId,
          variantId,
          input,
        ),
      );
    },
  );
  async function controlActor(c) {
    if (staffOrigin(c) !== "control") throw new HttpError(403, "access_denied");
    return identity(c, ["superadmin"]);
  }

  app.get("/api/exchange-rate", async (c) => c.json(await exchangeRate()));
  if (exchangeEnabled) {
    const path = "/api/admin/exchange-rates";
    const current = () => getExchangeSettings(pool, exchangeNow, holidays);
    app.get(path, async (c) => {
      await controlActor(c);
      return c.json(await current());
    });
    app.post(path + "/preview", async (c) => {
      await controlActor(c);
      return c.json(await previewExchangePolicy(pool, await json(c, fxPolicy)));
    });
    app.post(path, async (c) => {
      const actor = await controlActor(c);
      await saveExchangePolicy(pool, actor.userId, await json(c, fxPolicy));
      return c.json(await current());
    });
    app.post(path + "/refresh", async (c) => {
      const actor = await controlActor(c);
      await json(c, emptyObject);
      if (
        !(await synchronizeExchangeRate(pool, {
          actor: actor.userId,
          fetcher: exchangeFetcher,
          now: exchangeNow,
          holidays,
          log,
        }))
      ) {
        c.header("Retry-After", "60");
        throw new HttpError(429, "exchange_refresh_limited");
      }
      return c.json(await current());
    });
    app.post(path + "/review", async (c) => {
      const actor = await controlActor(c);
      await reviewExchangePublication(
        pool,
        actor.userId,
        await json(c, fxReview),
        exchangeNow,
        holidays,
      );
      return c.json(await current());
    });
  }
  app.get("/api/admin/staff-access", async (c) => {
    await controlActor(c);
    return c.json(await staffAccess(pool, staffInvitations));
  });

  app.post("/api/admin/staff-access/:id", async (c) => {
    const actor = await controlActor(c);
    const id = validated(z.string().min(1).max(128), c.req.param("id"));
    const expectedVersion = z.string().regex(/^\d{1,10}$/);
    const input = await json(
      c,
      z.union([
        z.strictObject({ role: z.literal("revoke"), expectedVersion }),
        z.strictObject({
          role: z.enum(scopedRoles),
          scopeId: z.uuid().transform((id) => id.toLowerCase()),
          expectedVersion,
        }),
      ]),
    );
    return c.json(
      await changeStaffAccess(pool, actor.userId, id, input, staffInvitations),
    );
  });
  app.get("/api/admin/access-summary", async (c) => {
    await identity(c, ["superadmin"]);
    const { rows } = await pool.query(
      "select role as id, count(*)::int as assignments from shopsure.memberships group by role order by role",
    );
    return c.json(rows);
  });
  app.post("/api/admin/demo-pickup-operator", async (c) => {
    const actor = await identity(c, ["superadmin"]);
    if (c.req.header("origin") !== config.STAFF_CONTROL_ORIGIN)
      throw new HttpError(403, "access_denied");
    if (config.AUTH_ALLOW_SIGNUP !== "false")
      throw new HttpError(503, "staff_provisioning_unavailable");
    const { password } = await json(
      c,
      z.strictObject({ password: z.string().min(12).max(128) }),
    );
    return transaction(pool, async (db) => {
      const {
        rows: [lock],
      } = await db.query(
        "select pg_try_advisory_xact_lock(291437813) as acquired",
      );
      if (!lock.acquired)
        throw new HttpError(409, "staff_provisioning_in_progress");
      await lockProvisioningEmail(db, demoOperatorEmail);
      const current = await db.query(
        "select 1 from shopsure.memberships where user_id=$1 and role='superadmin' for share",
        [actor.userId],
      );
      if (!current.rowCount) throw new HttpError(403, "access_denied");
      const scope = await db.query(
        `select 1 from shopsure.pickup_sites s where id=$1
         and coalesce((to_jsonb(s)->>'pilot_open')::boolean,true) for share`,
        [demoOperatorSite],
      );
      if (!scope.rowCount)
        throw new HttpError(409, "demo_pickup_site_unavailable");
      const existing = await db.query(
        'select 1 from shopsure_auth."user" where email=$1',
        [demoOperatorEmail],
      );
      if (existing.rowCount) throw new HttpError(409, "demo_operator_exists");
      await insertProvisionedAccount(
        db,
        config,
        {
          name: "ShopSure Demo Pickup Operator",
          email: demoOperatorEmail,
          password,
          role: "pickup_operator",
          pickupSiteId: demoOperatorSite,
        },
        actor.userId,
      );
      return c.json({ email: demoOperatorEmail, role: "pickup_operator" }, 201);
    });
  });
  app.get("/api/admin/demo-orders", async (c) => {
    await identity(c, admins);
    return c.json(await listDemoOrders(pool));
  });
  app.post("/api/admin/demo-orders/:id/collection-code", async (c) => {
    await identity(c, admins);
    const id = validated(z.uuid(), c.req.param("id")).toLowerCase();
    await json(c, emptyObject);
    return c.json(
      await issueDemoCollectionCode(pool, id, config.BETTER_AUTH_SECRET),
    );
  });
  app.get("/api/pickup/demo-orders", async (c) => {
    const actor = await identity(c, ["pickup_operator"]);
    if (!actor.pickupSiteId) throw new HttpError(403, "access_denied");
    return c.json(await listDemoOrders(pool, actor.pickupSiteId));
  });
  app.post("/api/pickup/demo-orders/:id/collect", async (c) => {
    const actor = await identity(c, ["pickup_operator"]);
    const id = validated(z.uuid(), c.req.param("id")).toLowerCase();
    const { code } = await json(
      c,
      z.strictObject({ code: z.string().regex(/^\d{10}\.[A-F0-9]{32}$/) }),
    );
    return c.json(
      await collectDemoOrder(
        pool,
        actor.userId,
        id,
        code,
        config.BETTER_AUTH_SECRET,
      ),
    );
  });
  app.post("/api/admin/demo-orders", async (c) => {
    const actor = await identity(c, admins);
    const input = await json(
      c,
      z.strictObject({
        key: z.uuid(),
        variantId: z.uuid(),
        quantity: z.number().int().min(1).max(10),
      }),
    );
    const result = await createDemoOrder(pool, actor.userId, input);
    return c.json(
      { id: result.id, stage: result.stage },
      result.created ? 201 : 200,
    );
  });
  app.post("/api/admin/demo-orders/:id/stage", async (c) => {
    const actor = await identity(c, admins);
    const id = validated(z.uuid(), c.req.param("id"));
    const { action } = await json(
      c,
      z.strictObject({ action: z.enum(["pack", "ready"]) }),
    );
    return c.json(await advanceDemoOrder(pool, actor.userId, id, action));
  });
  app.put("/api/admin/products/:id/markup", async (c) => {
    const actor = await identity(c, admins);
    const id = validated(z.uuid(), c.req.param("id"));
    const { minor } = await json(c, markup);
    await transaction(pool, async (db) => {
      const { rowCount } = await db.query(
        `update shopsure.products set markup_minor=$2 where id=$1
         ${catalogueReview ? "and not pilot_catalogue" : ""}`,
        [id, minor],
      );
      if (!rowCount) throw new HttpError(404, "product_not_found");
      await audit(db, actor.userId, "product_markup_updated", id);
    });
    search.invalidate();
    return c.json({ id, markup_minor: minor });
  });
  app.put("/api/admin/products/:id/image", async (c) => {
    const actor = await identity(c, admins);
    const id = validated(z.uuid(), c.req.param("id"));
    if (c.req.header("x-shopsure-request") !== "1")
      throw new HttpError(415, "unsupported_image");
    const product = await pool.query(
      `select 1 from shopsure.products where id=$1
       ${catalogueReview ? "and not pilot_catalogue" : ""}`,
      [id],
    );
    if (!product.rowCount) throw new HttpError(404, "product_not_found");
    const key = await storage.store(
      Buffer.from(await c.req.arrayBuffer()),
      c.req.header("content-type"),
    );
    await transaction(pool, async (db) => {
      const result = await db.query(
        "update shopsure.products set image_key=$2 where id=$1",
        [id, key],
      );
      if (!result.rowCount) throw new HttpError(404, "product_not_found");
      await audit(db, actor.userId, "product_image_updated", id);
    });
    search.invalidate();
    return c.json({ id, image_key: key });
  });
  app.get("/media/:key/:variant", async (c) => {
    const key = validated(z.uuid(), c.req.param("key"));
    const variant = validated(
      z.enum(["main", "thumb"]),
      c.req.param("variant"),
    );
    let image = pilotCatalogue
      ? await pilotPublicPhoto(pool, key, variant)
      : undefined;
    if (!image && qaMarketplace) {
      const { rows } = await pool.query(
        `select v.photo,v.mime from shopsure.qa_catalogue_views v
         join shopsure.products p on p.id=v.product_id
         where v.key=$1 and p.active and not p.pilot_catalogue
           and v.cover=p.image_key`,
        [key],
      );
      if (rows.length) {
        c.header("Content-Type", rows[0].mime);
        c.header("Cache-Control", "private, no-store");
        c.header("Cross-Origin-Resource-Policy", "cross-origin");
        return c.body(rows[0].photo);
      }
    }
    const pilotImage = Boolean(image);
    if (!image) {
      const product = await pool.query(
        "select 1 from shopsure.products where active and image_key=$1",
        [key],
      );
      if (!product.rowCount) throw new HttpError(404, "not_found");
      image = await storage.read(key, variant);
    }
    c.header("Content-Type", "image/webp");
    c.header(
      "Cache-Control",
      pilotImage ? "private, no-store" : "public, max-age=3600, immutable",
    );
    c.header("Cross-Origin-Resource-Policy", "cross-origin");
    return c.body(image);
  });
  function errorPayload(c, code, message) {
    return { error: code, code, message, requestId: c.get("requestId") };
  }

  app.notFound((c) =>
    c.json(errorPayload(c, "not_found", "This resource is unavailable."), 404),
  );
  app.onError((error, c) => {
    if (error instanceof HttpError) {
      if (
        c.req.path.startsWith("/api/retailer/application") ||
        c.req.path.startsWith("/api/admin/retailer-applications")
      )
        c.set("failureCode", error.code);
      if (error.retryAfter) c.header("Retry-After", String(error.retryAfter));
      const messages = {
        400: "Check the submitted information.",
        401: "Sign in to continue.",
        403: "You do not have permission for this operation.",
        404: "This resource is unavailable.",
        409: "The operation conflicts with the current state. Review the latest data.",
        422: "Check the submitted information.",
        429: "Too many requests. Wait before trying again.",
        503: "ShopSure is temporarily unavailable.",
      };
      return c.json(
        {
          ...errorPayload(
            c,
            error.code,
            (error.code === "pilot_product_blocked"
              ? "Staff withdrew this listing. Contact ShopSure before publishing."
              : messages[error.status]) ??
              "ShopSure could not complete this request.",
          ),
          ...(error.fieldErrors && { fieldErrors: error.fieldErrors }),
        },
        error.status,
      );
    }
    log(
      JSON.stringify({
        event: "request_failed",
        requestId: c.get("requestId"),
      }),
    );
    return c.json(
      errorPayload(
        c,
        "internal_error",
        "ShopSure could not confirm this request.",
      ),
      500,
    );
  });
  return app;
}
