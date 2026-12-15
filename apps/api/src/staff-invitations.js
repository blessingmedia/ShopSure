import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";
import {
  insertProvisionedAccount,
  lockProvisioningEmail,
} from "./provision-account.js";

const emailInput = z.string().trim().max(254).toLowerCase().pipe(z.email());
export const staffInvitationInput = z.discriminatedUnion("role", [
  z.strictObject({ email: emailInput, role: z.literal("admin") }),
  z.strictObject({ email: emailInput, role: z.literal("deliverer") }),
  z.strictObject({
    email: emailInput,
    role: z.literal("pickup_operator"),
    pickup_site_id: z.uuid(),
  }),
]);

export const staffRedemptionInput = z.strictObject({
  email: emailInput,
  code: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[^\u0000-\u001f\u007f-\u009f]+$/u),
  password: z.string().min(12).max(128),
});

function digest(code) {
  return createHash("sha256").update(code).digest();
}

async function isSuperadmin(db, actorId) {
  const { rowCount } = await db.query(
    "select 1 from shopsure.memberships where user_id=$1 and role='superadmin' for share",
    [actorId],
  );
  return rowCount === 1;
}

async function hasAccount(db, email) {
  const { rowCount } = await db.query(
    'select 1 from shopsure_auth."user" where email=$1',
    [email],
  );
  return rowCount === 1;
}

async function isOpenCentre(db, id) {
  const { rowCount } = await db.query(
    "select 1 from shopsure.pickup_sites where id=$1 and pilot_open for share",
    [id],
  );
  return rowCount === 1;
}

export function issueStaffInvitation(
  pool,
  actorId,
  { email, role, pickup_site_id: siteId },
) {
  return transaction(pool, async (db) => {
    await lockProvisioningEmail(db, email);
    if (!(await isSuperadmin(db, actorId)))
      throw new HttpError(403, "access_denied");
    if (await hasAccount(db, email))
      throw new HttpError(409, "invitation_account_exists");
    if (siteId && !(await isOpenCentre(db, siteId)))
      throw new HttpError(422, "staff_scope_not_found");

    const id = randomUUID();
    const code = randomBytes(32).toString("base64url");
    const {
      rows: [{ expires_at }],
    } = await db.query(
      `insert into shopsure.staff_invitations(email,id,code_digest,role,pickup_site_id,issued_by,expires_at)
       values($1,$2,$3,$4,$5,$6,statement_timestamp() + interval '24 hours')
       on conflict(email) do update set id=excluded.id,code_digest=excluded.code_digest,
         role=excluded.role,pickup_site_id=excluded.pickup_site_id,
         issued_by=excluded.issued_by,expires_at=excluded.expires_at
       returning expires_at`,
      [email, id, digest(code), role, siteId ?? null, actorId],
    );
    await audit(db, actorId, "staff_invitation_issued", id);
    return { id, code, expires_at };
  });
}

export function redeemStaffInvitation(
  pool,
  config,
  { email, code, name, password },
) {
  return transaction(pool, async (db) => {
    await lockProvisioningEmail(db, email);
    const {
      rows: [invitation],
    } = await db.query(
      `select id,role,pickup_site_id,issued_by from shopsure.staff_invitations
       where email=$1 and code_digest=$2 and expires_at > statement_timestamp() for update`,
      [email, digest(code)],
    );
    if (
      !invitation ||
      !(await isSuperadmin(db, invitation.issued_by)) ||
      (invitation.pickup_site_id &&
        !(await isOpenCentre(db, invitation.pickup_site_id))) ||
      (await hasAccount(db, email))
    )
      throw new HttpError(409, "invitation_unavailable");

    const consumed = await db.query(
      "delete from shopsure.staff_invitations where id=$1 and expires_at > statement_timestamp()",
      [invitation.id],
    );
    if (!consumed.rowCount) throw new HttpError(409, "invitation_unavailable");

    const userId = await insertProvisionedAccount(
      db,
      config,
      {
        name,
        email,
        password,
        role: invitation.role,
        pickupSiteId: invitation.pickup_site_id,
      },
      invitation.issued_by,
    );
    await audit(db, userId, "staff_invitation_redeemed", invitation.id);
  });
}
