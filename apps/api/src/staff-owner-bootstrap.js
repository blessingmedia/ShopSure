import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import {
  insertProvisionedAccount,
  lockProvisioningEmail,
} from "./provision-account.js";
import { staffRedemptionInput } from "./staff-invitations.js";

function digest(code) {
  return createHash("sha256").update(code).digest();
}

export function manageOwnerBootstrap(pool, config, command, input = {}) {
  if (config.AUTH_ALLOW_SIGNUP !== "false")
    throw new Error("owner_bootstrap_unavailable");
  const action = z.enum(["issue", "redeem", "revoke"]).parse(command);
  const email =
    action === "issue" || action === "redeem"
      ? staffRedemptionInput.shape.email.parse(input.email)
      : null;
  const details =
    action === "redeem"
      ? staffRedemptionInput.parse({ ...input, email })
      : null;

  return transaction(pool, async (db) => {
    // Serialize against the legacy provisioning command and other activations.
    await db.query("select pg_advisory_xact_lock(291437813)");
    const closed =
      await db.query(`select 1 from shopsure.memberships where role='superadmin'
      union all
      select 1 from shopsure.staff_owner_bootstrap where activated_at is not null
      limit 1`);
    if (closed.rowCount) throw new Error("owner_bootstrap_unavailable");

    if (action === "revoke") {
      const {
        rows: [revoked],
      } = await db.query(
        "delete from shopsure.staff_owner_bootstrap where singleton returning invitation_id",
      );
      if (!revoked) throw new Error("owner_bootstrap_unavailable");
      await audit(db, null, "owner_bootstrap_revoked", revoked.invitation_id);
      return { event: "owner_bootstrap_revoked" };
    }

    await lockProvisioningEmail(db, email);
    const account = await db.query(
      'select 1 from shopsure_auth."user" where email=$1',
      [email],
    );
    if (account.rowCount) throw new Error("owner_bootstrap_unavailable");

    if (action === "issue") {
      const id = randomUUID();
      const code = randomBytes(32).toString("base64url");
      const {
        rows: [issued],
      } = await db.query(
        `insert into shopsure.staff_owner_bootstrap(invitation_id,email,code_digest,expires_at)
         values($1,$2,$3,statement_timestamp()+interval '15 minutes')
         on conflict(singleton) do update set invitation_id=excluded.invitation_id,
           email=excluded.email,code_digest=excluded.code_digest,expires_at=excluded.expires_at
         returning expires_at`,
        [id, email, digest(code)],
      );
      await audit(db, null, "owner_bootstrap_issued", id);
      return {
        event: "owner_bootstrap_issued",
        code,
        expires_at: issued.expires_at,
      };
    }

    const {
      rows: [activated],
    } = await db.query(
      `update shopsure.staff_owner_bootstrap set activated_at=clock_timestamp(),
         email=null,code_digest=null,expires_at=null
       where singleton and email=$1 and code_digest=$2 and expires_at>statement_timestamp()
       returning invitation_id`,
      [email, digest(details.code)],
    );
    if (!activated) throw new Error("owner_bootstrap_unavailable");
    const userId = await insertProvisionedAccount(db, config, {
      name: details.name,
      email,
      password: details.password,
      role: "superadmin",
    });
    await audit(
      db,
      userId,
      "owner_bootstrap_activated",
      activated.invitation_id,
    );
    return { event: "owner_bootstrap_activated" };
  });
}
