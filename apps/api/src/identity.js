import { randomBytes } from "node:crypto";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { captcha, oneTimeToken } from "better-auth/plugins";
import {
  googleAccountOrigin,
  internalRelease,
  pilotCheckoutEnabled,
  pilotStaffInvitationsEnabled,
  qaCourierHandoffEnabled,
  qaNativeOrigin,
  qaRetailerHandoffEnabled,
} from "./config.js";

export const staffAuthBasePath = "/api/auth/staff";
export const staffWorkspace = {
  admin: "operator",
  superadmin: "control",
  retailer: "operator",
  pickup_operator: "operator",
};

export function isQaNativeCourierRequest(config, role, headers) {
  const origin = headers?.get("origin");
  return (
    (role === "deliverer" ||
      (role === "pickup_operator" && config.STAFF_SHIFTS_ENABLED === "true")) &&
    qaCourierHandoffEnabled(config) &&
    (origin == null || origin === qaNativeOrigin) &&
    headers?.get("expo-origin") === qaNativeOrigin
  );
}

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
  const qaHandoff = qaRetailerHandoffEnabled(config);
  const protectedStaff = internalRelease(config) || qaHandoff;
  const explicitMembership =
    protectedStaff || pilotStaffInvitationsEnabled(config);
  const origins = qaHandoff
    ? staff
      ? Object.values(config.staffOrigins).filter((origin) =>
          config.origins.includes(origin),
        )
      : [qaNativeOrigin]
    : config.origins;
  const allowedHostnames = origins
    .map((origin) => new URL(origin).hostname)
    .filter(Boolean);
  return betterAuth({
    appName: "ShopSure",
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    database,
    trustedOrigins: [
      ...origins,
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
          ...(protectedStaff && {
            session: { expiresIn: 8 * 60 * 60, disableSessionRefresh: true },
          }),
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
          account: { accountLinking: { disableImplicitLinking: true } },
          socialProviders: config.socialProviders,
          user: {
            async validateUserInfo({ user, source }) {
              if (source.action !== "link-account") return;
              const approved =
                googleAccountOrigin(config) &&
                source.method === "oauth" &&
                source.oauth?.providerId === "google" &&
                (await membership(membershipDatabase, user.id, true)).role ===
                  "customer";
              if (!approved) return { error: "customer_link_denied" };
            },
          },
        }),
    ...((!staff || explicitMembership) && {
      databaseHooks: {
        session: {
          create: {
            before: async (session, context) => {
              // Only email may use the pilot's operator and legacy role rules.
              const customerOnly =
                !staff &&
                !!config.socialProviders.google &&
                context?.path !== "/sign-in/email";
              const { role } = await membership(
                membershipDatabase,
                session.userId,
                explicitMembership || customerOnly,
              );
              const pilotOperator =
                !customerOnly &&
                pilotCheckoutEnabled(config) &&
                ["deliverer", "pickup_operator"].includes(role);
              const allowed = staff
                ? qaHandoff
                  ? Boolean(
                      staffWorkspace[role] &&
                      context?.headers?.get("origin") ===
                        config.staffOrigins[staffWorkspace[role]],
                    )
                  : Object.hasOwn(staffWorkspace, role)
                : role === "customer" ||
                  pilotOperator ||
                  (!customerOnly &&
                    context?.path === "/sign-in/email" &&
                    isQaNativeCourierRequest(config, role, context.headers));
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
        !protectedStaff && config.proxyIps.length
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

export function isStaffRole(role) {
  return role === "deliverer" || Object.hasOwn(staffWorkspace, role);
}

export async function checkStaffSession(database, session, role, touch = true) {
  const command = touch
    ? `update shopsure_auth.session s
       set "updatedAt" = greatest(s."updatedAt", clock_timestamp())`
    : "select 1 from shopsure_auth.session s";
  const { rowCount } = await database.query(
    `${command}
     where s.id=$1 and s."userId"=$2 and s."expiresAt">clock_timestamp()
       and s."createdAt">clock_timestamp()-interval '8 hours'
       and s."updatedAt">clock_timestamp()-make_interval(mins => $4::int)
       and exists (select 1 from shopsure.memberships m where m.user_id=$2 and m.role=$3)`,
    [
      session.session.id,
      session.user.id,
      role,
      role === "superadmin" ? 15 : 30,
    ],
  );
  if (!rowCount) throw new HttpError(401, "authentication_required");
}

export async function requireIdentity(
  auth,
  database,
  headers,
  allowed,
  explicit = false,
  staffTimeouts = false,
) {
  const session = await auth.api.getSession({
    headers,
    ...(staffTimeouts && { query: { disableRefresh: true } }),
  });
  if (!session) throw new HttpError(401, "authentication_required");
  const { role, retailer_id, pickup_site_id } = await membership(
    database,
    session.user.id,
    explicit,
  );
  if (!allowed.includes(role)) throw new HttpError(403, "access_denied");
  if (staffTimeouts) {
    if (isStaffRole(role)) await checkStaffSession(database, session, role);
    else if (!(await auth.api.getSession({ headers })))
      throw new HttpError(401, "authentication_required");
  }
  return {
    userId: session.user.id,
    role,
    retailerId: retailer_id,
    pickupSiteId: pickup_site_id,
  };
}
