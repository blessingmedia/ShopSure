import { PostgresDialect } from "kysely";
import { audit } from "./commerce.js";
import { createAuth } from "./identity.js";

export function lockProvisioningEmail(db, email) {
  return db.query("select pg_advisory_xact_lock(hashtextextended($1, 205))", [
    email,
  ]);
}

export function transactionProvisioningAuth(db, config) {
  // Better Auth must reuse the caller's connection and leave commit to the caller.
  return createAuth(
    {
      dialect: new PostgresDialect({
        pool: {
          connect: async () => ({ query: db.query.bind(db), release() {} }),
        },
      }),
      type: "postgres",
      transaction: false,
    },
    config,
    { provisioning: true, membershipDatabase: db },
  );
}

export async function insertProvisionedAccount(
  db,
  config,
  input,
  actor = null,
) {
  const { name, email, password, role, retailerId, pickupSiteId } = input;
  const auth = transactionProvisioningAuth(db, config);
  const created = await auth.api.signUpEmail({
    body: { name, email, password },
  });
  await db.query(
    "insert into shopsure.memberships(user_id,role,retailer_id,pickup_site_id) values($1,$2,$3,$4)",
    [created.user.id, role, retailerId ?? null, pickupSiteId ?? null],
  );
  await audit(db, actor, `account_provisioned_${role}`, created.user.id);
  return created.user.id;
}
