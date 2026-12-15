import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { internalRelease } from "./config.js";
import { HttpError } from "./identity.js";
import {
  lockProvisioningEmail,
  transactionProvisioningAuth,
} from "./provision-account.js";

export async function consumeRegistrationAttempt(
  pool,
  peer,
  purpose = "registration",
) {
  const { rowCount } = await pool.query(
    `insert into shopsure_auth."rateLimit" as attempts (id, key, count, "lastRequest")
     values ($1, $2, 1, floor(extract(epoch from statement_timestamp()) * 1000)::bigint)
     on conflict (key) do update set
       count = case when attempts."lastRequest" <= excluded."lastRequest" - 60000
         then 1 else attempts.count + 1 end,
       "lastRequest" = greatest(attempts."lastRequest", excluded."lastRequest")
     where attempts."lastRequest" <= excluded."lastRequest" - 60000 or attempts.count < 10`,
    [randomUUID(), `shopsure-${purpose}:${peer}`],
  );
  return rowCount === 1;
}

export async function registerCustomer(
  pool,
  config,
  { name, email, password, code },
) {
  const internal = internalRelease(config);
  if (!internal) {
    const expected = createHmac("sha256", config.AUTH_SIGNUP_PILOT_SECRET)
      .update(email)
      .digest("base64url");
    if (!timingSafeEqual(Buffer.from(code), Buffer.from(expected)))
      throw new HttpError(403, "registration_denied");
  }

  await transaction(pool, async (db) => {
    await lockProvisioningEmail(db, email);
    let purpose = "registration";
    if (internal) {
      const consumed = await db.query(
        `delete from shopsure.customer_enrollments where email=$1 and
            code_digest=$2 and expires_at > statement_timestamp() returning purpose`,
        [email, digest(code)],
      );
      if (!consumed.rowCount) throw new HttpError(403, "registration_denied");
      purpose = consumed.rows[0].purpose;
    }
    if (purpose === "recovery") {
      const userId = await currentCustomer(db, email);
      if (!userId) throw new HttpError(403, "registration_denied");
      const changed = await db.query(
        `update shopsure_auth.account set password=$1, "updatedAt"=statement_timestamp()
         where "userId"=$2 and "providerId"='credential'`,
        [await hashPassword(password), userId],
      );
      if (changed.rowCount !== 1)
        throw new HttpError(403, "registration_denied");
      await db.query('delete from shopsure_auth.session where "userId"=$1', [
        userId,
      ]);
      await audit(db, userId, "customer_account_recovered", userId);
      return;
    }
    const existing = await db.query(
      'select 1 from shopsure_auth."user" where email = $1',
      [email],
    );
    if (existing.rowCount) {
      if (internal) throw new HttpError(403, "registration_denied");
      return;
    }

    const auth = transactionProvisioningAuth(db, config);
    const { user } = await auth.api.signUpEmail({
      body: { name, email, password },
    });
    await db.query(
      "insert into shopsure.memberships (user_id, role) values ($1, 'customer')",
      [user.id],
    );
    await audit(db, user.id, "customer_registered", user.id);
  });
}

const digest = (code) => createHash("sha256").update(code).digest();

async function currentCustomer(db, email) {
  const { rows } = await db.query(
    `select u.id from shopsure_auth."user" u
     join shopsure.memberships m on m.user_id=u.id
     where u.email=$1 and m.role='customer' for share of m`,
    [email],
  );
  return rows[0]?.id;
}

export function changeCustomerEnrollment(pool, actor, { email, action }) {
  return transaction(pool, async (db) => {
    await lockProvisioningEmail(db, email);
    const authorized = await db.query(
      "select 1 from shopsure.memberships where user_id=$1 and role='superadmin' for share",
      [actor],
    );
    if (!authorized.rowCount) throw new HttpError(403, "access_denied");
    if (action === "revoke") {
      const {
        rows: [revoked],
      } = await db.query(
        "delete from shopsure.customer_enrollments where email=$1 returning id",
        [email],
      );
      if (revoked)
        await audit(db, actor, "customer_enrollment_revoked", revoked.id);
      return { ok: true };
    }
    const purpose = action === "recover" ? "recovery" : "registration";
    if (purpose === "recovery") {
      if (!(await currentCustomer(db, email)))
        throw new HttpError(404, "customer_not_found");
    } else {
      const existing = await db.query(
        'select 1 from shopsure_auth."user" where email=$1',
        [email],
      );
      if (existing.rowCount)
        throw new HttpError(409, "enrollment_account_exists");
    }
    const id = randomUUID();
    const code = randomBytes(32).toString("base64url");
    const {
      rows: [{ expires_at }],
    } = await db.query(
      `insert into shopsure.customer_enrollments(email,id,code_digest,purpose,expires_at)
       values($1,$2,$3,$4,statement_timestamp() + interval '24 hours')
       on conflict(email) do update set id=excluded.id,code_digest=excluded.code_digest,
         purpose=excluded.purpose,
         expires_at=excluded.expires_at returning expires_at`,
      [email, id, digest(code), purpose],
    );
    await audit(
      db,
      actor,
      purpose === "recovery"
        ? "customer_recovery_issued"
        : "customer_enrollment_issued",
      id,
    );
    return { id, code, expires_at };
  });
}
