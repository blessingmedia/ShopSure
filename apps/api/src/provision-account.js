import { audit } from "./commerce.js";

export async function insertProvisionedAccount(auth, db, input, actor = null) {
  const { name, email, password, role, retailerId, pickupSiteId } = input;
  const created = await auth.api.signUpEmail({
    body: { name, email, password },
  });
  await db.query('delete from shopsure_auth.session where "userId"=$1', [
    created.user.id,
  ]);
  await db.query(
    "insert into shopsure.memberships(user_id,role,retailer_id,pickup_site_id) values($1,$2,$3,$4)",
    [created.user.id, role, retailerId ?? null, pickupSiteId ?? null],
  );
  await audit(db, actor, `account_provisioned_${role}`, created.user.id);
}
