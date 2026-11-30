import { randomBytes } from "node:crypto";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { captcha, oneTimeToken } from "better-auth/plugins";
import {
  internalRelease,
  pilotCheckoutEnabled,
  pilotStaffInvitationsEnabled,
} from "./config.js";

export const staffAuthBasePath = "/api/auth/staff";
export const staffWorkspace = {
  admin: "operator",
  superadmin: "control",
  retailer: "operator",
  pickup_operator: "operator",
};

export async function membership(database, userId, explicit = false) {
  const { rows } = await database.query(
    "select role, retailer_id, pickup_site_id from shopsure.memberships where user_id = $1",
    [userId],
  );
  return rows[0] ?? { role: explicit ? null : "customer" };
}

export function createAuth(
  database,
  config,
  { staff = false, provisioning = false, membershipDatabase = database } = {},
) {
  const production = config.NODE_ENV === "production";
  const explicitMembership =
    internalRelease(config) || pilotStaffInvitationsEnabled(config);
  const allowedHostnames = config.origins
    .map((origin) => new URL(origin).hostname)
    .filter(Boolean);
  return betterAuth({
    appName: "ShopSure",
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    database,
    trustedOrigins: [
      ...config.origins,
      ...(config.NODE_ENV === "development" ? ["exp://**", "exps://**"] : []),
    ],
    logger: { disabled: true },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      ...(provisioning && { autoSignIn: false }),
    },
    ...(staff
      ? {
          basePath: staffAuthBasePath,
          plugins: [
            captcha({
              provider: "cloudflare-turnstile",
              secretKey: allowedHostnames.length
                ? config.TURNSTILE_SECRET_KEY
                : undefined,
              endpoints: ["/sign-in/email"],
              expectedAction: "staff-login",
              allowedHostnames,
            }),
            oneTimeToken({
              disableClientRequest: true,
              expiresIn: 1,
              storeToken: "hashed",
              generateToken: (_session, ctx) => {
                const binding = ctx.headers?.get("x-shopsure-handoff-binding");
                if (!binding) throw new APIError("BAD_REQUEST");
                return `${binding}.${randomBytes(32).toString("base64url")}`;
              },
            }),
          ],
        }
      : {
          plugins: [expo()],
          socialProviders: config.socialProviders,
        }),
    ...((!staff || explicitMembership) && {
      databaseHooks: {
        session: {
          create: {
            before: async (session) => {
              const { role } = await membership(
                membershipDatabase,
                session.userId,
                explicitMembership,
              );
              const pilotOperator =
                pilotCheckoutEnabled(config) &&
                ["deliverer", "pickup_operator"].includes(role);
              const allowed = staff
                ? Object.hasOwn(staffWorkspace, role)
                : role === "customer" || pilotOperator;
              if (!allowed)
                throw new APIError("UNAUTHORIZED", {
                  code: "INVALID_EMAIL_OR_PASSWORD",
                  message: "Invalid email or password",
                });
            },
          },
        },
      },
    }),
    advanced: {
      cookiePrefix: "shopsure",
      useSecureCookies: production,
      defaultCookieAttributes: production
        ? { sameSite: "none", partitioned: true }
        : {},
      ipAddress:
        !internalRelease(config) && config.proxyIps.length
          ? { trustedProxies: config.proxyIps }
          : { ipAddressHeaders: ["x-shopsure-peer-ip"] },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      ...(staff && {
        customRules: { "/one-time-token/verify": { window: 60, max: 15 } },
      }),
    },
  });
}

export class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export async function requireIdentity(
  auth,
  database,
  headers,
  allowed,
  explicit = false,
) {
  const session = await auth.api.getSession({ headers });
  if (!session) throw new HttpError(401, "authentication_required");
  const { role, retailer_id, pickup_site_id } = await membership(
    database,
    session.user.id,
    explicit,
  );
  if (!allowed.includes(role)) throw new HttpError(403, "access_denied");
  return {
    userId: session.user.id,
    role,
    retailerId: retailer_id,
    pickupSiteId: pickup_site_id,
  };
}
