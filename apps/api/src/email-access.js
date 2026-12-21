import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { audit } from "./commerce.js";
import { consumeRegistrationAttempt } from "./customer-registration.js";
import { transaction } from "./db.js";
import { HttpError, staffWorkspace } from "./identity.js";
import {
  admitsQaCustomerOtp,
  canSendShopCode,
  issueChallenge,
  matchesChallenge,
} from "./owner-mail.js";
import { contactDetails, sealOnboardingDetails } from "./onboarding-details.js";
import { readPilotOperatingPolicy } from "./pilot-operating-policy.js";
import {
  insertProvisionedAccount,
  lockProvisioningEmail,
} from "./provision-account.js";

const email = z.string().trim().max(254).toLowerCase().pipe(z.email());
const requestInput = z.strictObject({ email });
const resetInput = requestInput.extend({
  code: z.string().regex(/^\d{6}$/),
  password: z.string().min(12).max(128),
});
const signupInput = resetInput.extend({
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[^\p{Cc}]+$/u),
});
const detailedSignupInput = resetInput.extend({ details: contactDetails });
const storageKey = (email, purpose, workspace) =>
  `shopsure-email-access:${purpose}:${workspace ?? "native"}:${email}`;

async function targetAccount(db, email, purpose, workspace) {
  const {
    rows: [account],
  } = await db.query(
    `select u.id,u."emailVerified",m.role from shopsure_auth."user" u
     left join shopsure.memberships m on u.id=m.user_id where u.email=$1`,
    [email],
  );
  if (purpose === "signup") return account ? null : { id: null };
  if (!account) return null;
  if (purpose === "customer-reset")
    return account.role === "customer" ? account : null;
  if (purpose === "retailer-application")
    return account.role === "customer" && account.emailVerified
      ? account
      : null;
  if (!account.emailVerified) return null;
  return Object.hasOwn(staffWorkspace, account.role) &&
    staffWorkspace[account.role] === workspace
    ? account
    : null;
}

export function requestEmailCode(pool, config, { email, purpose, workspace }) {
  return transaction(pool, async (db) => {
    await lockProvisioningEmail(db, email);
    if (!(await targetAccount(db, email, purpose, workspace))) return null;
    const key = storageKey(email, purpose, workspace);
    const id = randomUUID();
    const { code, record } = issueChallenge(config.BETTER_AUTH_SECRET, {
      id,
      purpose,
      email,
    });
    const { rowCount } = await db.query(
      `insert into shopsure_auth.verification (id,identifier,value,"expiresAt") values ($1,$1,$2,$3)
       on conflict(id) do update set value=excluded.value,"expiresAt"=excluded."expiresAt", "updatedAt"=statement_timestamp()
       where verification."updatedAt" <= statement_timestamp() - interval '1 minute'`,
      [
        key,
        JSON.stringify({ id, hash: record.hash.toString("hex"), attempts: 5 }),
        new Date(record.expires),
      ],
    );
    if (rowCount !== 1) return null;
    if (
      admitsQaCustomerOtp(config, purpose) &&
      !(await consumeRegistrationAttempt(db, "shared", "qa-customer-mail"))
    )
      throw new HttpError(429, "email_access_limited");
    return { id, purpose, email, code };
  });
}

export function finishEmailAccess(
  pool,
  config,
  { email, purpose, workspace, code, name, password, details },
  { db: callerTransaction } = {},
) {
  const verify = async (db) => {
    await lockProvisioningEmail(db, email);
    const key = storageKey(email, purpose, workspace);
    const {
      rows: [stored],
    } = await db.query(
      `select value,"expiresAt" from shopsure_auth.verification
       where id=$1 and "expiresAt">statement_timestamp() for update`,
      [key],
    );
    if (!stored) return false;
    const state = JSON.parse(stored.value);
    if (state.attempts <= 0) return false;
    const record = {
      expires: stored.expiresAt.getTime(),
      hash: Buffer.from(state.hash, "hex"),
    };
    if (
      !matchesChallenge(
        config.BETTER_AUTH_SECRET,
        record,
        { id: state.id, purpose, email },
        code,
      )
    ) {
      await db.query(
        "update shopsure_auth.verification set value=$2 where id=$1",
        [key, JSON.stringify({ ...state, attempts: state.attempts - 1 })],
      );
      return false;
    }
    const account = await targetAccount(db, email, purpose, workspace);
    if (
      purpose === "signup" &&
      config.QA_OPERATING_POLICY_ENABLED === "true" &&
      (config.QA_REQUIRE_SIGNUP_LOCATION === "true" ||
        details?.country ||
        details?.city)
    ) {
      const policy = await readPilotOperatingPolicy(db, true);
      if (
        details?.country !== policy.signup_country ||
        !policy.signup_cities.includes(details?.city) ||
        !/^\+[1-9]\d{6,14}$/.test(details?.phone ?? "")
      )
        throw new HttpError(409, "signup_location_changed");
    }
    await db.query("delete from shopsure_auth.verification where id=$1", [key]);
    if (!account) return false;
    if (purpose === "retailer-application") return true;
    if (purpose === "signup") {
      const id = await insertProvisionedAccount(db, config, {
        name: details ? `${details.first_name} ${details.surname}` : name,
        email,
        password,
        role: "customer",
      });
      await db.query(
        `update shopsure_auth."user" set "emailVerified"=true where id=$1`,
        [id],
      );
      if (details) {
        await db.query(
          "select set_config('shopsure.onboarding_customer',$1,true)",
          [id],
        );
        await db.query(
          "insert into shopsure.customer_onboarding_details(user_id,details) values($1,$2)",
          [
            id,
            sealOnboardingDetails(
              config.BETTER_AUTH_SECRET,
              id,
              "customer",
              details,
            ),
          ],
        );
      }
      await audit(db, id, "customer_email_signup_verified", id);
      return true;
    }
    const { rows } = await db.query(
      `select k.id from shopsure_auth.account k join shopsure.memberships m on m.user_id=k."userId"
       where k."userId"=$1 and k."providerId"='credential' and m.role=$2 for update of k for share of m`,
      [account.id, account.role],
    );
    if (rows.length !== 1) return false;
    await db.query(
      `update shopsure_auth.account set password=$1,"updatedAt"=statement_timestamp() where id=$2`,
      [await hashPassword(password), rows[0].id],
    );
    if (purpose === "customer-reset" && !account.emailVerified)
      await db.query(
        `update shopsure_auth."user" set "emailVerified"=true where id=$1`,
        [account.id],
      );
    await db.query(`delete from shopsure_auth.session where "userId"=$1`, [
      account.id,
    ]);
    await audit(
      db,
      account.id,
      purpose === "staff-reset"
        ? "staff_email_password_reset"
        : "customer_email_password_reset",
      account.id,
    );
    return true;
  };
  return callerTransaction
    ? verify(callerTransaction)
    : transaction(pool, verify);
}

export function registerEmailAccess(
  app,
  { pool, config, mail, peerIp, json, staffOrigin, log },
) {
  for (const [path, purpose] of [
    ["/api/auth/email-signup", "signup"],
    ["/api/auth/email-recovery", "customer-reset"],
    ["/api/auth/staff/email-recovery", "staff-reset"],
  ]) {
    const workspaceFor = (c) => {
      c.header("Cache-Control", "no-store");
      if (purpose === "staff-reset") return staffOrigin(c);
      const origin = c.req.header("expo-origin") ?? c.req.header("origin");
      if (
        !origin ||
        !config.origins.includes(origin) ||
        !["shopsure://", "shopsure-pilotci://"].includes(origin)
      )
        throw new HttpError(403, "origin_denied");
    };
    app.post(path + "/request", async (c) => {
      const workspace = workspaceFor(c);
      const input = await json(c, requestInput);
      if (
        !(await consumeRegistrationAttempt(
          pool,
          peerIp(c) || "unknown",
          "email-access",
        ))
      ) {
        c.header("Retry-After", "60");
        throw new HttpError(429, "email_access_limited");
      }
      if (canSendShopCode(config, input.email, purpose)) {
        const notice = await requestEmailCode(pool, config, {
          ...input,
          purpose,
          workspace,
        });
        if (notice)
          void mail(notice).catch(() =>
            log({ event: "auth_email_delivery_unconfirmed", purpose }),
          );
      }
      return c.json({ ok: true });
    });
    app.post(path + "/confirm", async (c) => {
      const workspace = workspaceFor(c);
      const input = await json(
        c,
        purpose === "signup"
          ? config.ONBOARDING_DETAILS_ENABLED === "true"
            ? detailedSignupInput
            : signupInput
          : resetInput,
      );
      if (
        !(await consumeRegistrationAttempt(
          pool,
          peerIp(c) || "unknown",
          "email-access",
        ))
      ) {
        c.header("Retry-After", "60");
        throw new HttpError(429, "email_access_limited");
      }
      if (
        !canSendShopCode(config, input.email, purpose) ||
        !(await finishEmailAccess(pool, config, {
          ...input,
          purpose,
          workspace,
        }))
      )
        throw new HttpError(403, "email_code_invalid");
      return c.json({ ok: true });
    });
  }
}
