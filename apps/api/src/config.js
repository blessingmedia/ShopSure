import { z } from "zod";
import { isIP } from "node:net";
import { validDate } from "./rbz-source.js";

export const qaNativeOrigin = "shopsure-pilotci://";
const qaApiOrigin = "https://shopsure-shopsure-qa-api.54llhf.easypanel.host";
const liveNativeOrigin = "shopsure://";
const qaOperatorOrigin = "https://shopsure-staff-qa-operations.pages.dev";
const qaControlOrigin = "https://shopsure-staff-qa-control.pages.dev";

export function googleLinkEnabled(config) {
  return (
    !!config.socialProviders.google &&
    config.origins.includes(qaNativeOrigin) &&
    config.BETTER_AUTH_URL.startsWith("https://") &&
    config.PAYNOW_MODE === "disabled" &&
    config.INTERNAL_RELEASE_ENABLED === "false" &&
    config.INVESTOR_DEMO_ENABLED === "false"
  );
}

function liveGoogleConfigured(config) {
  return (
    config.AUTH_GOOGLE_LIVE_NATIVE_ENABLED === "true" &&
    config.AUTH_GOOGLE_ENABLED === "true" &&
    internalRelease(config) &&
    config.origins.includes(liveNativeOrigin) &&
    !config.origins.includes(qaNativeOrigin) &&
    config.BETTER_AUTH_URL !== qaApiOrigin
  );
}

export function googleAccountOrigin(config) {
  if (liveGoogleConfigured(config) && config.socialProviders.google)
    return liveNativeOrigin;
  return googleLinkEnabled(config) ? qaNativeOrigin : null;
}

const schema = z.object({
  NODE_ENV: z
    .enum(["production", "development", "test"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_REVISION: z
    .string()
    .regex(/^[a-f0-9]{40}$/)
    .optional(),
  DATABASE_URL: z.string().regex(/^postgres(?:ql)?:\/\//),
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  TURNSTILE_SECRET_KEY: z.string().trim().min(1).optional(),
  TRUSTED_ORIGINS: z.string().default("shopsure://"),
  STAFF_CONTROL_ORIGIN: z
    .string()
    .default("https://shopsure-control.pages.dev"),
  STAFF_OPERATOR_ORIGIN: z
    .string()
    .default("https://shopsure-operator.pages.dev"),
  UPLOAD_ROOT: z.string().min(1).default("/app/data/uploads"),
  AUTH_ALLOW_SIGNUP: z.enum(["true", "false"]).default("false"),
  AUTH_SIGNUP_PILOT_SECRET: z.string().trim().optional(),
  AUTH_EMAIL_OTP_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_PREMIUM_ENABLED: z.enum(["true", "false"]).default("false"),
  RETAILER_COMMISSION_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_RETAILER_BUSINESS_DOCUMENTS: z.enum(["true", "false"]).default("false"),
  PILOT_RETAILER_REQUIRE_BUSINESS_DOCUMENTS: z
    .enum(["true", "false"])
    .default("false"),
  PILOT_RETAILER_SELFIE_REQUIRED: z.enum(["true", "false"]).default("false"),
  PILOT_CATALOGUE_MANUAL_REVIEW: z.enum(["true", "false"]).default("true"),
  ONBOARDING_DETAILS_ENABLED: z.enum(["true", "false"]).default("false"),
  AUTH_EMAIL_OTP_PUBLIC: z.enum(["true", "false"]).default("false"),
  QA_OPEN_CUSTOMER_OTP_ENABLED: z.enum(["true", "false"]).default("false"),
  QA_OPERATING_POLICY_ENABLED: z.enum(["true", "false"]).default("false"),
  QA_REQUIRE_SIGNUP_LOCATION: z.enum(["true", "false"]).default("false"),
  RETAILER_EMAIL_UPDATES_ENABLED: z.enum(["true", "false"]).default("false"),
  AUTH_EMAIL_OTP_SENDER: z.email().optional(),
  AUTH_EMAIL_SECURITY_SENDER: z.email().optional(),
  RETAILER_EMAIL_SENDER: z.email().optional(),
  SHOP_EMAIL_REPLY_TO: z.email().optional(),
  AUTH_EMAIL_OTP_RECIPIENTS: z.string().default(""),
  AUTH_EMAIL_OTP_RESEND_KEY: z.string().trim().min(1).optional(),
  AUTH_TRUSTED_PROXIES: z.string().default(""),
  VISUAL_EMBEDDER_URL: z
    .string()
    .url()
    .refine((value) => {
      const url = URL.parse(value);
      return (
        url &&
        ["http:", "https:"].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        url.pathname === "/"
      );
    })
    .optional(),
  VISUAL_EMBEDDER_TOKEN: z
    .string()
    .regex(/^[A-Za-z0-9_-]{32,}$/)
    .optional(),
  VISUAL_SEARCH_MIN_SIMILARITY: z
    .string()
    .trim()
    .min(1)
    .pipe(z.coerce.number().min(0).max(1))
    .optional(),
  EXCHANGE_RATES_ENABLED: z.enum(["true", "false"]).default("false"),
  RBZ_REFRESH_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
  RBZ_PUBLIC_HOLIDAYS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((date) => date.trim())
        .filter(Boolean),
    )
    .refine((dates) => dates.length <= 100 && dates.every(validDate)),
  PAYNOW_MODE: z.enum(["disabled", "sandbox"]).default("disabled"),
  INVESTOR_DEMO_ENABLED: z.enum(["true", "false"]).default("false"),
  INTERNAL_RELEASE_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_CHECKOUT_ENABLED: z.enum(["true", "false"]).default("false"),
  QA_RETAILER_HANDOFF_ENABLED: z.enum(["true", "false"]).default("false"),
  STAFF_SHIFTS_ENABLED: z.enum(["true", "false"]).default("false"),
  QA_COURIER_HANDOFF_ENABLED: z.enum(["true", "false"]).default("false"),
  QA_MARKETPLACE_ENABLED: z.enum(["true", "false"]).default("false"),
  QA_CHECKOUT_ENABLED: z.enum(["true", "false"]).default("false"),
  QA_COLLECTION_ONLY_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_TAXONOMY_ENABLED: z.enum(["true", "false"]).default("false"),
  TRENDS_ENABLED: z.enum(["true", "false"]).default("false"),
  QA_TRENDS_ENABLED: z.enum(["true", "false"]).default("false"),
  QA_TRENDS_EDITOR_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_RETAILER_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_STUDIO_ORDER_HISTORY_ENABLED: z
    .enum(["true", "false"])
    .default("false"),
  PILOT_STUDIO_COVER_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_STORE_SETTINGS_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_STUDIO_FULFILMENT_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_STUDIO_PRODUCT_LIMIT: z.coerce
    .number()
    .int()
    .min(50)
    .max(5000)
    .default(50),
  PILOT_CATALOGUE_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_CATALOGUE_DETAILS_ENABLED: z.enum(["true", "false"]).default("false"),
  QA_CATALOGUE_CATEGORIES_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_CATALOGUE_REVIEW_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_CUSTOMER_STATE_ENABLED: z.enum(["true", "false"]).default("false"),
  PILOT_STAFF_INVITATIONS_ENABLED: z.enum(["true", "false"]).default("false"),
  PAYNOW_INTEGRATION_ID: z.string().regex(/^\d+$/).optional(),
  PAYNOW_INTEGRATION_KEY: z.string().min(1).optional(),
  PAYNOW_TEST_EMAIL: z.email().optional(),
  AUTH_GOOGLE_LIVE_NATIVE_ENABLED: z.enum(["true", "false"]).default("false"),
  AUTH_GOOGLE_ENABLED: z.enum(["true", "false"]).default("false"),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  AUTH_APPLE_ENABLED: z.enum(["true", "false"]).default("false"),
  APPLE_CLIENT_ID: z.string().min(1).optional(),
  APPLE_CLIENT_SECRET: z.string().min(1).optional(),
});

export function internalRelease(config) {
  return (
    config.NODE_ENV === "production" &&
    config.INTERNAL_RELEASE_ENABLED === "true"
  );
}

export function pilotEnvironmentEnabled(config) {
  return (
    config.NODE_ENV === "test" ||
    (config.NODE_ENV === "production" &&
      config.INVESTOR_DEMO_ENABLED === "true") ||
    internalRelease(config)
  );
}

export function pilotCheckoutEnabled(config) {
  return (
    pilotEnvironmentEnabled(config) &&
    config.PAYNOW_MODE === "disabled" &&
    config.PILOT_CHECKOUT_ENABLED === "true"
  );
}

export function qaRetailerHandoffEnabled(config) {
  const hasExpectedOrigins =
    config.origins.includes(qaOperatorOrigin) &&
    (config.origins.length === 2 ||
      (config.origins.length === 3 &&
        config.staffOrigins.control === qaControlOrigin &&
        config.origins.includes(qaControlOrigin)));
  return (
    config.QA_RETAILER_HANDOFF_ENABLED === "true" &&
    config.NODE_ENV === "production" &&
    config.BETTER_AUTH_URL === qaApiOrigin &&
    config.QA_CHECKOUT_ENABLED === "true" &&
    config.QA_MARKETPLACE_ENABLED === "true" &&
    googleLinkEnabled(config) &&
    config.AUTH_ALLOW_SIGNUP === "false" &&
    config.AUTH_APPLE_ENABLED === "false" &&
    config.staffOrigins.operator === qaOperatorOrigin &&
    hasExpectedOrigins &&
    Boolean(config.TURNSTILE_SECRET_KEY) &&
    !/^[123]x0{31}AA$/.test(config.TURNSTILE_SECRET_KEY)
  );
}

export function qaCourierHandoffEnabled(config) {
  return (
    config.QA_COURIER_HANDOFF_ENABLED === "true" &&
    qaRetailerHandoffEnabled(config)
  );
}

export function qaCheckoutEnabled(config) {
  return (
    config.QA_CHECKOUT_ENABLED === "true" &&
    config.NODE_ENV === "production" &&
    googleLinkEnabled(config) &&
    config.BETTER_AUTH_URL === qaApiOrigin &&
    ((config.origins.length === 1 && config.origins[0] === qaNativeOrigin) ||
      qaRetailerHandoffEnabled(config)) &&
    config.AUTH_ALLOW_SIGNUP === "false" &&
    config.AUTH_APPLE_ENABLED === "false"
  );
}

export function qaMarketplaceEnabled(config) {
  return config.QA_MARKETPLACE_ENABLED === "true" && qaCheckoutEnabled(config);
}

export function qaOpenCustomerOtpEnabled(config) {
  return (
    config.QA_OPEN_CUSTOMER_OTP_ENABLED === "true" &&
    config.AUTH_EMAIL_OTP_ENABLED === "true" &&
    config.ONBOARDING_DETAILS_ENABLED === "true" &&
    qaRetailerHandoffEnabled(config)
  );
}

export function catalogueReviewEnabled(config) {
  return (
    config.NODE_ENV === "production" ||
    (config.NODE_ENV === "test" &&
      config.PILOT_CATALOGUE_REVIEW_ENABLED === "true")
  );
}

export function catalogueManualReviewRequired(config) {
  return (
    config.PILOT_CATALOGUE_MANUAL_REVIEW !== "false" ||
    (config.NODE_ENV !== "test" && !qaMarketplaceEnabled(config))
  );
}

export function pilotStaffInvitationsEnabled(config) {
  if (
    config.QA_COURIER_HANDOFF_ENABLED === "true" &&
    qaCourierHandoffEnabled(config)
  )
    return (
      config.STAFF_SHIFTS_ENABLED === "true" &&
      config.PILOT_STAFF_INVITATIONS_ENABLED === "true" &&
      config.PAYNOW_MODE === "disabled" &&
      config.AUTH_EMAIL_OTP_ENABLED === "true"
    );
  return (
    (config.NODE_ENV === "test" || internalRelease(config)) &&
    pilotCheckoutEnabled(config) &&
    config.PILOT_STAFF_INVITATIONS_ENABLED === "true" &&
    (config.AUTH_GOOGLE_ENABLED === "false" || liveGoogleConfigured(config)) &&
    config.AUTH_APPLE_ENABLED === "false"
  );
}

export function readConfig(env = process.env) {
  const result = schema.safeParse(env);
  if (!result.success) {
    throw new Error(
      `Invalid environment variable names: ${result.error.issues.map((issue) => issue.path.join(".")).join(", ")}`,
    );
  }
  const config = result.data;
  const recipients = config.AUTH_EMAIL_OTP_RECIPIENTS.split(",")
    .map((recipient) => recipient.trim().toLowerCase())
    .filter(Boolean);
  config.AUTH_EMAIL_OTP_RECIPIENTS = [...new Set(recipients)].join(",");
  const publicMail = config.AUTH_EMAIL_OTP_PUBLIC === "true";
  if (
    config.AUTH_EMAIL_OTP_ENABLED === "true" ||
    config.RETAILER_EMAIL_UPDATES_ENABLED === "true"
  ) {
    if (
      !config.AUTH_EMAIL_OTP_SENDER ||
      !config.AUTH_EMAIL_OTP_RESEND_KEY ||
      (!publicMail &&
        (!recipients.length ||
          !recipients.every((value) => z.email().safeParse(value).success)))
    )
      throw new Error(
        "ShopSure email requires a sender, provider credential and recipient policy",
      );
    if (
      publicMail &&
      config.NODE_ENV === "production" &&
      (config.BETTER_AUTH_URL === qaApiOrigin ||
        !config.AUTH_TRUSTED_PROXIES.trim())
    )
      throw new Error(
        "Public ShopSure email requires a live API and a configured trusted proxy",
      );
  }
  const httpsOnly = config.NODE_ENV === "production";
  function webOrigin(value) {
    const url = new URL(value);
    if (
      (httpsOnly
        ? url.protocol !== "https:"
        : !["http:", "https:"].includes(url.protocol)) ||
      url.origin !== value ||
      value.includes("*")
    ) {
      throw new Error(
        "Expected an exact web origin in BETTER_AUTH_URL or TRUSTED_ORIGINS",
      );
    }
    return url.origin;
  }
  config.BETTER_AUTH_URL = webOrigin(config.BETTER_AUTH_URL);
  const allowQaNativeOrigin =
    config.INTERNAL_RELEASE_ENABLED === "false" &&
    config.INVESTOR_DEMO_ENABLED === "false";
  config.origins = [
    ...new Set(
      config.TRUSTED_ORIGINS.split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ].map((value) =>
    value === "shopsure://" || (allowQaNativeOrigin && value === qaNativeOrigin)
      ? value
      : webOrigin(value),
  );
  config.staffOrigins = {
    control: webOrigin(config.STAFF_CONTROL_ORIGIN),
    operator: webOrigin(config.STAFF_OPERATOR_ORIGIN),
  };
  if (config.staffOrigins.control === config.staffOrigins.operator)
    throw new Error("Staff workspace origins must be distinct");
  if (
    config.PILOT_STUDIO_FULFILMENT_ENABLED === "true" &&
    ((config.NODE_ENV !== "test" && !internalRelease(config)) ||
      !pilotCheckoutEnabled(config) ||
      config.PILOT_RETAILER_ENABLED !== "true" ||
      config.PILOT_CATALOGUE_ENABLED !== "true")
  )
    throw new Error(
      "Studio fulfilment requires the isolated no-money catalogue pilot",
    );
  if (
    config.PILOT_CATALOGUE_DETAILS_ENABLED === "true" &&
    ((config.NODE_ENV !== "test" && !internalRelease(config)) ||
      config.PILOT_RETAILER_ENABLED !== "true" ||
      config.PILOT_CATALOGUE_ENABLED !== "true" ||
      config.PAYNOW_MODE !== "disabled")
  )
    throw new Error(
      "Studio details require an isolated catalogue with payments disabled",
    );
  if (
    config.AUTH_ALLOW_SIGNUP === "true" &&
    ((!internalRelease(config) &&
      (config.NODE_ENV !== "test" ||
        (config.AUTH_SIGNUP_PILOT_SECRET?.length ?? 0) < 32 ||
        config.AUTH_SIGNUP_PILOT_SECRET === config.BETTER_AUTH_SECRET)) ||
      config.PAYNOW_MODE !== "disabled" ||
      config.AUTH_GOOGLE_ENABLED !== "false" ||
      config.AUTH_APPLE_ENABLED !== "false")
  ) {
    throw new Error(
      "Signup requires the isolated pilot and a separate enrollment secret",
    );
  }
  if (
    config.AUTH_GOOGLE_LIVE_NATIVE_ENABLED === "true" &&
    !liveGoogleConfigured(config)
  )
    throw new Error(
      "Native Google requires the exact internal release origins",
    );
  if (config.INTERNAL_RELEASE_ENABLED === "true") {
    const { control, operator } = config.staffOrigins;
    const exactOrigins = [control, operator, "shopsure://"];
    if (
      !internalRelease(config) ||
      config.INVESTOR_DEMO_ENABLED !== "false" ||
      config.PAYNOW_MODE !== "disabled" ||
      (config.AUTH_GOOGLE_ENABLED !== "false" &&
        !liveGoogleConfigured(config)) ||
      config.AUTH_APPLE_ENABLED !== "false" ||
      !env.STAFF_CONTROL_ORIGIN ||
      !env.STAFF_OPERATOR_ORIGIN ||
      control === config.BETTER_AUTH_URL ||
      operator === config.BETTER_AUTH_URL ||
      config.origins.length !== exactOrigins.length ||
      !exactOrigins.every((origin) => config.origins.includes(origin)) ||
      !config.TURNSTILE_SECRET_KEY ||
      /^[123]x0{31}AA$/.test(config.TURNSTILE_SECRET_KEY)
    )
      throw new Error(
        "Internal release requires production HTTPS, exact workspace origins, managed Turnstile and disabled payments and approved native auth settings",
      );
  }
  if (config.INVESTOR_DEMO_ENABLED === "true") {
    if (!httpsOnly)
      throw new Error("Investor demo requires NODE_ENV=production");
    const { control, operator } = config.staffOrigins;
    if (
      !env.STAFF_CONTROL_ORIGIN ||
      !env.STAFF_OPERATOR_ORIGIN ||
      control === config.BETTER_AUTH_URL ||
      operator === config.BETTER_AUTH_URL ||
      ![control, operator, "shopsure://"].every((origin) =>
        config.origins.includes(origin),
      )
    ) {
      throw new Error(
        "Investor demo requires explicit, distinct API and staff origins and allows both staff origins and shopsure:// in TRUSTED_ORIGINS",
      );
    }
    if (
      !config.TURNSTILE_SECRET_KEY ||
      /^[123]x0{31}AA$/.test(config.TURNSTILE_SECRET_KEY)
    ) {
      throw new Error("Investor demo requires a production Turnstile secret");
    }
    if (
      config.PAYNOW_MODE !== "disabled" ||
      config.AUTH_ALLOW_SIGNUP !== "false" ||
      config.AUTH_GOOGLE_ENABLED !== "false" ||
      config.AUTH_APPLE_ENABLED !== "false"
    ) {
      throw new Error(
        "Investor demo requires payments, signup and social login disabled",
      );
    }
  }
  config.proxyIps = config.AUTH_TRUSTED_PROXIES.split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);
  if (config.proxyIps.some((ip) => !isIP(ip)))
    throw new Error("AUTH_TRUSTED_PROXIES requires exact IP addresses");
  config.socialProviders = {};
  for (const provider of ["google", "apple"]) {
    const name = provider.toUpperCase();
    if (config[`AUTH_${name}_ENABLED`] !== "true") continue;
    const clientId = config[`${name}_CLIENT_ID`];
    const clientSecret = config[`${name}_CLIENT_SECRET`];
    if (!clientId || !clientSecret)
      throw new Error(`Missing enabled ${provider} configuration`);
    config.socialProviders[provider] = {
      clientId,
      clientSecret,
      disableImplicitSignUp: true,
      disableSignUp: true,
    };
  }
  if (
    httpsOnly &&
    config.socialProviders.google &&
    !liveGoogleConfigured(config) &&
    (!googleLinkEnabled(config) ||
      (config.origins.length !== 1 && !qaRetailerHandoffEnabled(config)) ||
      config.AUTH_ALLOW_SIGNUP !== "false" ||
      config.AUTH_APPLE_ENABLED !== "false" ||
      !/^https:\/\/shopsure-(shopsure-)?qa-api\.[a-z0-9-]+\.easypanel\.host$/.test(
        config.BETTER_AUTH_URL,
      ))
  )
    throw new Error("Google requires the isolated HTTPS QA service");
  if (
    config.QA_CATALOGUE_CATEGORIES_ENABLED === "true" &&
    (!httpsOnly || !googleLinkEnabled(config))
  )
    throw new Error(
      "QA catalogue categories require the isolated HTTPS QA service",
    );
  if (
    config.STAFF_SHIFTS_ENABLED === "true" &&
    (config.INVESTOR_DEMO_ENABLED === "true" ||
      (!pilotCheckoutEnabled(config) && !qaCourierHandoffEnabled(config)))
  )
    throw new Error("Staff shifts require isolated fulfilment");
  if (
    config.PILOT_STAFF_INVITATIONS_ENABLED === "true" &&
    !pilotStaffInvitationsEnabled(config)
  )
    throw new Error(
      "Staff invitations require the isolated no-money checkout pilot",
    );
  if (
    config.QA_RETAILER_HANDOFF_ENABLED === "true" &&
    !qaRetailerHandoffEnabled(config)
  )
    throw new Error(
      "Retailer handoff requires exact QA origins, managed Turnstile and the no-money QA marketplace",
    );
  if (
    config.QA_COURIER_HANDOFF_ENABLED === "true" &&
    !qaCourierHandoffEnabled(config)
  )
    throw new Error(
      "QA courier handoff requires the isolated retailer rehearsal",
    );
  if (config.QA_MARKETPLACE_ENABLED === "true" && !qaMarketplaceEnabled(config))
    throw new Error("QA marketplace requires isolated QA checkout");
  if (
    config.PILOT_CUSTOMER_STATE_ENABLED === "true" &&
    ((config.NODE_ENV !== "test" &&
      !internalRelease(config) &&
      !qaMarketplaceEnabled(config)) ||
      config.PAYNOW_MODE !== "disabled")
  )
    throw new Error("Customer state requires the isolated no-money pilot");
  if (
    config.QA_OPERATING_POLICY_ENABLED === "true" &&
    (!qaRetailerHandoffEnabled(config) ||
      config.ONBOARDING_DETAILS_ENABLED !== "true")
  )
    throw new Error("Operating policy requires the shared no-money QA API");
  if (
    config.QA_REQUIRE_SIGNUP_LOCATION === "true" &&
    config.QA_OPERATING_POLICY_ENABLED !== "true"
  )
    throw new Error(
      "Required signup locations need an active QA operating policy",
    );
  if (
    config.QA_OPEN_CUSTOMER_OTP_ENABLED === "true" &&
    !qaOpenCustomerOtpEnabled(config)
  )
    throw new Error("Open customer OTPs require the shared no-money QA API");
  if (
    config.QA_COLLECTION_ONLY_ENABLED === "true" &&
    !qaRetailerHandoffEnabled(config)
  )
    throw new Error(
      "Collection-only checkout requires the shared no-money QA API",
    );
  if (
    config.TRENDS_ENABLED === "true" &&
    (config.PILOT_CUSTOMER_STATE_ENABLED !== "true" ||
      (!qaMarketplaceEnabled(config) &&
        (config.PILOT_RETAILER_ENABLED !== "true" ||
          config.PILOT_CATALOGUE_ENABLED !== "true")))
  )
    throw new Error(
      "Marketplace Trends requires customer state, retailer Studio and catalogue uploads",
    );
  if (config.QA_TRENDS_ENABLED === "true" && !qaMarketplaceEnabled(config))
    throw new Error(
      "Trends recommendations require the shared no-money QA marketplace",
    );
  if (
    config.QA_TRENDS_EDITOR_ENABLED === "true" &&
    config.QA_TRENDS_ENABLED !== "true"
  )
    throw new Error(
      "The Trends editor requires active QA Trends recommendations",
    );
  if (config.QA_CHECKOUT_ENABLED === "true" && !qaCheckoutEnabled(config))
    throw new Error(
      "QA checkout requires the isolated no-money HTTPS QA service",
    );
  if (
    config.PAYNOW_MODE === "sandbox" &&
    !(
      config.PAYNOW_INTEGRATION_ID &&
      config.PAYNOW_INTEGRATION_KEY &&
      config.PAYNOW_TEST_EMAIL
    )
  ) {
    throw new Error(
      "Sandbox requires PAYNOW_INTEGRATION_ID, PAYNOW_INTEGRATION_KEY and PAYNOW_TEST_EMAIL",
    );
  }
  if (
    config.VISUAL_EMBEDDER_URL &&
    (!config.VISUAL_EMBEDDER_TOKEN ||
      config.VISUAL_SEARCH_MIN_SIMILARITY === undefined)
  ) {
    throw new Error(
      "Visual search requires the private embedder token and a calibrated similarity cutoff",
    );
  }
  return config;
}
