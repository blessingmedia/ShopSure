import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { PostgresDialect } from "kysely";
import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { createAuth, HttpError } from "./identity.js";

export async function consumeRegistrationAttempt(pool, peer) {
  const { rowCount } = await pool.query(
    `insert into shopsure_auth."rateLimit" as attempts (id, key, count, "lastRequest")
     values ($1, $2, 1, floor(extract(epoch from statement_timestamp()) * 1000)::bigint)
     on conflict (key) do update set
       count = case when attempts."lastRequest" <= excluded."lastRequest" - 60000
         then 1 else attempts.count + 1 end,
       "lastRequest" = greatest(attempts."lastRequest", excluded."lastRequest")
     where attempts."lastRequest" <= excluded."lastRequest" - 60000 or attempts.count < 10`,
    [randomUUID(), `shopsure-registration:${peer}`],
  );
  return rowCount === 1;
}

export async function registerCustomer(
  pool,
  config,
  { name, email, password, code },
) {
  const expected = createHmac("sha256", config.AUTH_SIGNUP_PILOT_SECRET)
    .update(email)
    .digest("base64url");
  if (!timingSafeEqual(Buffer.from(code), Buffer.from(expected)))
    throw new HttpError(403, "registration_denied");

  await transaction(pool, async (db) => {
    await db.query("select pg_advisory_xact_lock(hashtextextended($1, 205))", [
      email,
    ]);
    const existing = await db.query(
      'select 1 from shopsure_auth."user" where email = $1',
      [email],
    );
    if (existing.rowCount) return;

    // Keep Better Auth's user and credential writes inside the membership transaction.
    const auth = createAuth(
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
      { provisioning: true },
    );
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
