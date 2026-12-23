import { z } from "zod";
import {
  pilotCheckoutEnabled,
  qaCourierHandoffEnabled,
  readConfig,
} from "./config.js";
import { openDatabase, transaction } from "./db.js";
import {
  insertProvisionedAccount,
  lockProvisioningEmail,
} from "./provision-account.js";

const inputs = z.object({
  PROVISION_NAME: z.string().trim().min(1).max(80),
  PROVISION_EMAIL: z.email().transform((value) => value.toLowerCase()),
  PROVISION_PASSWORD: z.string().min(12).max(128),
  PROVISION_ROLE: z
    .enum([
      "customer",
      "retailer",
      "pickup_operator",
      "deliverer",
      "admin",
      "superadmin",
    ])
    .default("superadmin"),
  PROVISION_RETAILER_ID: z.uuid().optional(),
  PROVISION_PICKUP_SITE_ID: z.uuid().optional(),
});

let pool;
try {
  const config = readConfig();
  if (config.AUTH_ALLOW_SIGNUP !== "false")
    throw new Error("Provisioning requires public sign-up disabled");
  const input = inputs.safeParse(process.env);
  if (!input.success)
    throw new Error("Invalid provisioning environment names or values");
  const {
    PROVISION_NAME: name,
    PROVISION_EMAIL: email,
    PROVISION_PASSWORD: password,
    PROVISION_ROLE: role,
    PROVISION_RETAILER_ID: retailerId,
    PROVISION_PICKUP_SITE_ID: pickupSiteId,
  } = input.data;
  if (
    role === "deliverer" &&
    !pilotCheckoutEnabled(config) &&
    !(qaCourierHandoffEnabled(config) && email.endsWith("@example.invalid"))
  )
    throw new Error("Courier provisioning requires the isolated pilot");
  if ((role === "retailer") !== Boolean(retailerId))
    throw new Error("Retailer role requires a retailer ID");
  if ((role === "pickup_operator") !== Boolean(pickupSiteId))
    throw new Error("Pickup operator requires a site ID");
  pool = openDatabase(config);
  const result = await transaction(pool, async (db) => {
    await db.query("select pg_advisory_xact_lock(291437813)");
    if (
      ["superadmin", "admin", "deliverer", "pickup_operator"].includes(role)
    ) {
      const {
        rows: [target],
      } = await db.query(
        "select to_regclass('shopsure.staff_owner_bootstrap') is not null as protected_target",
      );
      if (target.protected_target)
        throw new Error("Use staff onboarding on this target");
    }
    await lockProvisioningEmail(db, email);
    const existing = await db.query(
      `select u.id,m.role,m.retailer_id,m.pickup_site_id from shopsure_auth."user" u
      left join shopsure.memberships m on m.user_id=u.id where u.email=$1`,
      [email],
    );
    if (existing.rowCount) {
      const user = existing.rows[0];
      if (
        user.role === role &&
        user.retailer_id === (retailerId ?? null) &&
        user.pickup_site_id === (pickupSiteId ?? null)
      )
        return "already_provisioned";
      throw new Error("Existing account requires manual review");
    }
    if (role === "superadmin") {
      const result = await db.query(
        "select 1 from shopsure.memberships where role='superadmin' limit 1",
      );
      if (result.rowCount)
        throw new Error("The initial superadmin already exists");
    }
    if (retailerId) {
      const result = await db.query(
        "select 1 from shopsure.retailers where id=$1 for share",
        [retailerId],
      );
      if (!result.rowCount) throw new Error("Retailer does not exist");
    }
    if (pickupSiteId) {
      const result = await db.query(
        `select 1 from shopsure.pickup_sites s where id=$1
         and coalesce((to_jsonb(s)->>'pilot_open')::boolean,true) for share`,
        [pickupSiteId],
      );
      if (!result.rowCount) throw new Error("Pickup site does not exist");
    }
    await insertProvisionedAccount(db, config, {
      name,
      email,
      password,
      role,
      retailerId,
      pickupSiteId,
    });
    return "account_provisioned";
  });
  console.log(JSON.stringify({ event: result }));
} catch {
  console.error(
    JSON.stringify({
      event: "provision_failed",
      detail:
        "Verify protected input, account uniqueness and the applicable scope.",
    }),
  );
  process.exitCode = 1;
} finally {
  await pool?.end();
}
