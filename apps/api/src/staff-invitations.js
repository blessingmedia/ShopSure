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

async function issuerRole(db, actorId) {
  const { rows } = await db.query(
    "select role from shopsure.memberships where user_id=$1 for share",
    [actorId],
  );
  return rows[0]?.role;
}

function canIssue(actorRole, role) {
  return (
    actorRole === "superadmin" ||
    (actorRole === "admin" &&
      (role === "deliverer" || role === "pickup_operator"))
  );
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
    const actorRole = await issuerRole(db, actorId);
    if (!canIssue(actorRole, role)) throw new HttpError(403, "access_denied");
    if (await hasAccount(db, email))
      throw new HttpError(409, "invitation_account_exists");
    if (siteId && !(await isOpenCentre(db, siteId)))
      throw new HttpError(422, "staff_scope_not_found");

    const id = randomUUID();
    const code = randomBytes(32).toString("base64url");
    const {
      rows: [issued],
    } = await db.query(
      `insert into shopsure.staff_invitations as invitations(email,id,code_digest,role,pickup_site_id,issued_by,expires_at)
       values($1,$2,$3,$4,$5,$6,statement_timestamp() + interval '24 hours')
       on conflict(email) do update set id=excluded.id,code_digest=excluded.code_digest,
         role=excluded.role,pickup_site_id=excluded.pickup_site_id,
         issued_by=excluded.issued_by,expires_at=excluded.expires_at
       where $7 or invitations.role <> 'admin'
       returning expires_at`,
      [
        email,
        id,
        digest(code),
        role,
        siteId ?? null,
        actorId,
        actorRole === "superadmin",
      ],
    );
    if (!issued) throw new HttpError(409, "invitation_control_reserved");
    await audit(db, actorId, "staff_invitation_issued", id);
    return { id, code, expires_at: issued.expires_at };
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
      !canIssue(await issuerRole(db, invitation.issued_by), invitation.role) ||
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

export function revokeStaffInvitation(pool, actor, invitationId) {
  return transaction(pool, async (db) => {
    if (
      !canIssue(actor.role, "deliverer") ||
      (await issuerRole(db, actor.userId)) !== actor.role
    )
      throw new HttpError(403, "access_denied");

    // The ID changes on reissue. A stale request cannot cancel its replacement.
    const {
      rows: [revoked],
    } = await db.query(
      `delete from shopsure.staff_invitations
       where id=$1 and expires_at > statement_timestamp()
         and ($3 or (issued_by=$2 and role in ('deliverer','pickup_operator')))
       returning id`,
      [invitationId, actor.userId, actor.role === "superadmin"],
    );
    if (!revoked) throw new HttpError(404, "invitation_not_found");
    await audit(db, actor.userId, "staff_invitation_revoked", revoked.id);
    return { ok: true };
  });
}
