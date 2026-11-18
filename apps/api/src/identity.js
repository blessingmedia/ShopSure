import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";

export function createAuth(database, config) {
  const production = config.NODE_ENV === "production";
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
    },
    plugins: [expo()],
    socialProviders: config.socialProviders,
    advanced: {
      cookiePrefix: "shopsure",
      useSecureCookies: production,
      defaultCookieAttributes: production
        ? { sameSite: "none", partitioned: true }
        : {},
      ipAddress: config.proxyIps.length
        ? { trustedProxies: config.proxyIps }
        : { ipAddressHeaders: ["x-shopsure-peer-ip"] },
    },
    rateLimit: { enabled: true, storage: "database" },
  });
}

export class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export async function requireIdentity(auth, database, headers, allowed) {
  const session = await auth.api.getSession({ headers });
  if (!session) throw new HttpError(401, "authentication_required");
  const { rows } = await database.query(
    "select role, retailer_id, pickup_site_id from shopsure.memberships where user_id = $1",
    [session.user.id],
  );
  const { role, retailer_id, pickup_site_id } = rows[0] ?? { role: "customer" };
  if (!allowed.includes(role)) throw new HttpError(403, "access_denied");
  return {
    userId: session.user.id,
    role,
    retailerId: retailer_id,
    pickupSiteId: pickup_site_id,
  };
}
