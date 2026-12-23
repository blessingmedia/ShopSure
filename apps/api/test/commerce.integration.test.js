import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { demoCollectionCode } from "../src/demo-orders.js";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";
import { openDatabase, transaction } from "../src/db.js";
import { migrate } from "../src/migrate.js";
import { exerciseExpoAuthProxy } from "./exercise-expo-auth-proxy.js";
import { exerciseExchangeRates } from "./exercise-exchange-rates.js";
import { exerciseGoogleLink } from "./exercise-google-link.js";
import { exerciseGoogleOwnership } from "./exercise-google-ownership.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
const rehearseRuntimeRole = process.env.SHOPSURE_TEST_RUNTIME_ROLE === "1";
const config = readConfig({
  NODE_ENV: "test",
  DATABASE_URL: databaseUrl ?? "postgres://localhost/unused",
  BETTER_AUTH_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET: randomBytes(48).toString("hex"),
  TRUSTED_ORIGINS:
    "https://operator.example,https://control.example,shopsure://",
  STAFF_OPERATOR_ORIGIN: "https://operator.example",
  STAFF_CONTROL_ORIGIN: "https://control.example",
  TURNSTILE_SECRET_KEY: "fixture-turnstile-key",
  PAYNOW_MODE: "sandbox",
  PAYNOW_INTEGRATION_ID: "123",
  PAYNOW_INTEGRATION_KEY: randomBytes(32).toString("hex"),
  PAYNOW_TEST_EMAIL: "merchant@example.com",
});

function signed(fields) {
  const input = new URLSearchParams(fields);
  input.set(
    "Hash",
    createHash("sha512")
      .update([...input.values()].join("") + config.PAYNOW_INTEGRATION_KEY)
      .digest("hex"),
  );
  return input.toString();
}

test(
  "auth and commerce use PostgreSQL through checkout, payment, pickup and audit",
  { skip: !databaseUrl },
  async (t) => {
    if (rehearseRuntimeRole) {
      const target = new URL(databaseUrl);
      assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(target.hostname));
      assert.equal(target.pathname, "/shopsure_test");
    }
    const pool = openDatabase(config);
    t.after(() => pool.end());
    const uploadRoot = await mkdtemp(join(tmpdir(), "shopsure-api-test-"));
    t.after(() => rm(uploadRoot, { recursive: true, force: true }));
    await migrate(pool);
    await migrate(pool);
    let runtimePool = pool;
    if (rehearseRuntimeRole) {
      const {
        rows: [{ server_version_num }],
      } = await pool.query("show server_version_num");
      assert.equal(server_version_num, "180007");
      await pool.query(
        await readFile(
          new URL("../tools/runtime-role.sql", import.meta.url),
          "utf8",
        ),
      );
      const password = randomBytes(32).toString("hex");
      await pool.query(
        `create role shopsure_runtime_fixture login in role shopsure_runtime password '${password}'`,
      );
      const login = new URL(databaseUrl);
      login.username = "shopsure_runtime_fixture";
      login.password = password;
      runtimePool = openDatabase({ DATABASE_URL: login.href });
      t.after(() => runtimePool.end());
      const {
        rows: [access],
      } = await runtimePool.query(
        `select rolsuper, rolbypassrls, rolcreaterole, rolcreatedb,
               has_schema_privilege('shopsure', 'CREATE') as can_create,
               pg_has_role(current_user, c.relowner, 'MEMBER') as can_assume_owner,
               c.relrowsecurity and c.relforcerowsecurity as cart_rls_enforced,
               has_table_privilege('shopsure.cart_items', 'TRUNCATE') as can_truncate_cart,
               has_table_privilege('shopsure.audit', 'UPDATE, DELETE, TRUNCATE') as can_edit_audit,
               has_column_privilege('shopsure.audit', 'occurred_at', 'INSERT') as can_set_audit_time,
               has_column_privilege('shopsure.memberships', 'user_id', 'UPDATE') as can_move_membership,
               has_table_privilege('shopsure_migrations.applied', 'INSERT, UPDATE, DELETE') as can_edit_ledger
          from pg_roles cross join pg_class c
          where rolname = current_user and c.oid = 'shopsure.cart_items'::regclass`,
      );
      assert.deepEqual(access, {
        rolsuper: false,
        rolbypassrls: false,
        rolcreaterole: false,
        rolcreatedb: false,
        can_create: false,
        can_assume_owner: false,
        cart_rls_enforced: true,
        can_truncate_cart: false,
        can_edit_audit: false,
        can_set_audit_time: false,
        can_move_membership: false,
        can_edit_ledger: false,
      });
    }
    const env = { ...process.env, ...config, NODE_ENV: "test" };
    const run = (name, extra) =>
      execFileSync(
        process.execPath,
        [fileURLToPath(new URL(`../src/${name}.js`, import.meta.url))],
        { env: { ...env, ...extra }, encoding: "utf8" },
      );
    run("seed", { SHOPSURE_DEMO_SEED: "true" });
    const suffix = randomUUID();
    const credentials = (role) => ({
      PROVISION_NAME: role,
      PROVISION_EMAIL: `${role}-${suffix}@example.com`,
      PROVISION_PASSWORD: randomBytes(32).toString("hex"),
      PROVISION_ROLE: role,
      ...(role === "retailer" && {
        PROVISION_RETAILER_ID: "d0000000-0000-4000-8000-000000000001",
      }),
      ...(role === "pickup_operator" && {
        PROVISION_PICKUP_SITE_ID: "d0000000-0000-4000-8000-000000000005",
      }),
    });
    const accounts = Object.fromEntries(
      ["customer", "admin", "superadmin", "retailer", "pickup_operator"].map(
        (role) => [role, credentials(role)],
      ),
    );
    for (const account of Object.values(accounts)) run("provision", account);
    assert.match(run("provision", accounts.admin), /already_provisioned/);

    const pollUrl =
      "https://www.paynow.co.zw/Interface/CheckPayment/?guid=test";
    const browserUrl = "https://www.paynow.co.zw/Payment/ConfirmPayment/test";
    let reference;
    let counter = 0;
    let providerStatus = "Created";
    const update = () =>
      signed({
        Reference: reference,
        PaynowReference: String(
          1000000 + Math.floor(Math.random() * 100000000),
        ),
        Amount: "1.25",
        Currency: "USD",
        Status: providerStatus,
        PollUrl: pollUrl,
      });
    let peer = 1;
    const subnet = randomBytes(2);
    const app = createApp({
      config: { ...config, UPLOAD_ROOT: uploadRoot },
      pool: runtimePool,
      log: () => {},
      peerIp: () => `10.${subnet[0]}.${subnet[1]}.${peer}`,
      fetcher: async (url, init) => {
        if (url.endsWith("initiatetransaction")) {
          counter++;
          reference = init.body.get("reference");
          assert.equal(init.body.get("amount"), "1.25");
          return new Response(
            signed({ Status: "Ok", BrowserUrl: browserUrl, PollUrl: pollUrl }),
          );
        }
        assert.equal(url, pollUrl);
        return new Response(update());
      },
    });
    const request = (
      path,
      {
        method = "GET",
        cookie,
        body,
        type = "application/json",
        origin,
        expoOrigin,
        captchaToken,
        expectedCartQuantity,
        targetApp = app,
      } = {},
    ) =>
      targetApp.request(path, {
        method,
        headers: {
          ...(cookie && { cookie }),
          ...(origin && { origin }),
          ...(expoOrigin && { "expo-origin": expoOrigin }),
          ...(captchaToken && { "x-captcha-response": captchaToken }),
          ...(expectedCartQuantity !== undefined && {
            "x-shopsure-cart-quantity": expectedCartQuantity,
          }),
          ...(body !== undefined && {
            "content-type": type,
            "x-shopsure-request": "1",
          }),
        },
        body:
          body === undefined
            ? undefined
            : type === "application/json"
              ? JSON.stringify(body)
              : body,
      });
    const enrolledCustomers = [];
    await t.test(
      "Expo browser handoff respects the configured Google client",
      () => exerciseExpoAuthProxy(runtimePool),
    );
    await t.test("controlled customer registration", async (registration) => {
      const capabilityPath = "/api/auth/registration";
      const signupPath = "/api/auth/sign-up/email";
      const secret = randomBytes(32).toString("hex");
      const registrationConfig = readConfig({
        ...config,
        PAYNOW_MODE: "disabled",
        RBZ_PUBLIC_HOLIDAYS: "",
        UPLOAD_ROOT: uploadRoot,
        AUTH_ALLOW_SIGNUP: "true",
        AUTH_SIGNUP_PILOT_SECRET: secret,
      });
      let registrationPeer = 200;
      const startCandidate = () =>
        createApp({
          config: registrationConfig,
          pool: runtimePool,
          log: () => {},
          peerIp: () => `10.${subnet[0]}.${subnet[1]}.${registrationPeer}`,
        });
      let candidate = startCandidate();
      const call = (path, options) =>
        request(path, {
          expoOrigin: "shopsure://",
          targetApp: candidate,
          ...options,
        });
      const account = (label) => {
        const email = `${label}-${suffix}@example.com`;
        return {
          name: "  Registration fixture  ",
          email,
          password: randomBytes(24).toString("hex"),
          code: createHmac("sha256", secret).update(email).digest("base64url"),
        };
      };
      const signup = (body) => call(signupPath, { method: "POST", body });
      const signIn = ({ email, password }) =>
        call("/api/auth/sign-in/email", {
          method: "POST",
          body: { email, password },
        });
      const cookiesFrom = (response) =>
        response.headers
          .getSetCookie()
          .map((value) => value.split(";")[0])
          .join("; ");
      const assertRegistered = async (response) => {
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { ok: true });
        assert.equal(response.headers.get("set-cookie"), null);
      };
      const assertRejected = async (response, status, code) => {
        assert.equal(response.status, status);
        assert.equal((await response.json()).code, code);
        assert.equal(response.headers.get("set-cookie"), null);
      };
      const usersWithEmail = (email) =>
        pool.query(
          'select id from shopsure_auth."user" where lower(email)=$1',
          [email],
        );

      await registration.test(
        "registration is off by default and inputs are strict",
        async () => {
          const input = account("rejected-signup");
          const disabled = await request(capabilityPath);
          assert.equal(disabled.status, 200);
          assert.deepEqual(await disabled.json(), { enabled: false });
          await assertRejected(
            await request(signupPath, { method: "POST", body: input }),
            404,
            "not_found",
          );
          const enabled = await call(capabilityPath);
          assert.equal(enabled.status, 200);
          assert.deepEqual(await enabled.json(), { enabled: true });
          for (const path of [
            "request-password-reset",
            "send-verification-email",
          ]) {
            await assertRejected(
              await call(`/api/auth/${path}`, {
                method: "POST",
                body: { email: input.email },
              }),
              404,
              "not_found",
            );
          }
          const missingRequestHeader = await candidate.request(signupPath, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(input),
          });
          await assertRejected(missingRequestHeader, 415, "json_required");
          const malformedJson = await candidate.request(signupPath, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-shopsure-request": "1",
            },
            body: "{",
          });
          await assertRejected(malformedJson, 400, "invalid_input");
          for (const invalid of [
            { ...input, name: "  " },
            { ...input, email: "invalid" },
            { ...input, password: "short" },
            { ...input, password: "x".repeat(129) },
            { ...input, role: "admin" },
          ]) {
            await assertRejected(await signup(invalid), 400, "invalid_input");
          }
          await assertRejected(
            await signup({ ...input, code: account("different-email").code }),
            403,
            "registration_denied",
          );
          assert.equal((await usersWithEmail(input.email)).rowCount, 0);
        },
      );

      await registration.test(
        "one credential survives concurrent registration, API recreation and sign-out",
        async () => {
          registrationPeer++;
          const input = account("new-customer");
          const [first, second] = await Promise.all([
            signup({ ...input, email: input.email.toUpperCase() }),
            signup(input),
          ]);
          assert.equal(first.status, 200);
          assert.equal(first.headers.get("set-cookie"), null);
          await first.body.cancel();
          await assertRegistered(second);
          assert.equal((await usersWithEmail(input.email)).rowCount, 1);
          const { rows } = await pool.query(
            `select u.id, u.name, u.email, u."emailVerified", m.role, m.retailer_id,
                  m.pickup_site_id, a."providerId", a.password,
                  (select count(*)::int from shopsure_auth.session s where s."userId"=u.id) as sessions
             from shopsure_auth."user" u
             join shopsure.memberships m on m.user_id=u.id
             join shopsure_auth.account a on a."userId"=u.id
            where u.email=$1`,
            [input.email],
          );
          assert.equal(rows.length, 1);
          const { id, password, ...stored } = rows[0];
          assert.ok(id);
          assert.ok(typeof password === "string" && password.length > 0);
          assert.notEqual(password, input.password);
          assert.deepEqual(stored, {
            name: "Registration fixture",
            email: input.email,
            emailVerified: false,
            role: "customer",
            retailer_id: null,
            pickup_site_id: null,
            providerId: "credential",
            sessions: 0,
          });
          const registrationEvents = await pool.query(
            "select actor_id from shopsure.audit where action='customer_registered' and subject_id=$1",
            [id],
          );
          assert.deepEqual(registrationEvents.rows, [{ actor_id: id }]);

          const duplicate = {
            ...input,
            password: randomBytes(24).toString("hex"),
          };
          await assertRegistered(await signup(duplicate));
          const refused = await signIn(duplicate);
          assert.equal(refused.status, 401);
          assert.equal(refused.headers.get("set-cookie"), null);
          const signedIn = await signIn(input);
          assert.equal(signedIn.status, 200);
          const cookie = cookiesFrom(signedIn);
          assert.match(cookie, /shopsure\.session_token=/);
          candidate = startCandidate();
          const restored = await call("/api/auth/get-session", { cookie });
          assert.equal(restored.status, 200);
          assert.equal((await restored.json()).user.id, id);
          const me = await call("/api/me", { cookie });
          assert.equal(me.status, 200);
          assert.equal((await me.json()).role, "customer");
          assert.equal(
            (await call("/api/admin/audit", { cookie })).status,
            403,
          );

          const other = account("other-new-customer");
          await assertRegistered(await signup(other));
          const otherSignIn = await signIn(other);
          assert.equal(otherSignIn.status, 200);
          const otherCookie = cookiesFrom(otherSignIn);
          assert.match(otherCookie, /shopsure\.session_token=/);
          assert.notEqual(otherCookie, cookie);
          const otherSession = await call("/api/auth/get-session", {
            cookie: otherCookie,
          });
          assert.equal(otherSession.status, 200);
          const { user: otherUser } = await otherSession.json();
          assert.equal(otherUser.email, other.email);
          assert.notEqual(otherUser.id, id);
          const variantId = "d0000000-0000-4000-8000-000000000003";
          const changeBag = (quantity, expectedCartQuantity) =>
            call("/api/cart", {
              method: "PUT",
              cookie,
              body: { variantId, quantity },
              expectedCartQuantity,
            });
          const added = await changeBag(1, "0");
          assert.equal(added.status, 200);
          assert.deepEqual(
            (await added.json()).map((line) => line.quantity),
            [1],
          );
          const otherBag = await call("/api/cart", { cookie: otherCookie });
          assert.equal(otherBag.status, 200);
          assert.deepEqual(await otherBag.json(), []);
          assert.equal((await changeBag(0, "1")).status, 200);

          const sessionCount = () =>
            pool.query(
              'select id from shopsure_auth.session where "userId"=$1',
              [id],
            );
          assert.equal((await sessionCount()).rowCount, 1);
          const loggedOut = await call("/api/auth/sign-out", {
            method: "POST",
            cookie,
            body: {},
          });
          assert.equal(loggedOut.status, 200);
          assert.equal((await call("/api/me", { cookie })).status, 401);
          assert.equal((await sessionCount()).rowCount, 0);
          assert.equal(
            (await call("/api/me", { cookie: otherCookie })).status,
            200,
          );
          assert.equal(
            (
              await call("/api/auth/sign-out", {
                method: "POST",
                cookie: otherCookie,
                body: {},
              })
            ).status,
            200,
          );
          for (const [userId, { email, password }] of [
            [id, input],
            [otherUser.id, other],
          ]) {
            enrolledCustomers.push({
              userId,
              PROVISION_EMAIL: email,
              PROVISION_PASSWORD: password,
            });
          }
        },
      );

      await registration.test(
        "an interrupted account write can be retried",
        async () => {
          registrationPeer++;
          const input = account("interrupted-registration");
          await pool.query(
            `alter table shopsure.memberships add constraint registration_fixture_refuse_customer
             check (role <> 'customer') not valid`,
          );
          try {
            const interrupted = await signup(input);
            assert.equal(interrupted.status, 500);
            assert.equal(interrupted.headers.get("set-cookie"), null);
            assert.equal((await usersWithEmail(input.email)).rowCount, 0);
          } finally {
            await pool.query(
              "alter table shopsure.memberships drop constraint registration_fixture_refuse_customer",
            );
          }
          await assertRegistered(await signup(input));
          assert.equal((await usersWithEmail(input.email)).rowCount, 1);
        },
      );

      await registration.test(
        "Google sign-in honors the enrolled customer and existing link",
        async (google) => {
          registrationPeer++;
          const input = account("google-customer");
          await assertRegistered(await signup(input));
          const { rows } = await usersWithEmail(input.email);
          await exerciseGoogleOwnership(google, {
            pool: runtimePool,
            request,
            cookiesFrom,
            email: input.email,
            userId: rows[0].id,
          });
        },
      );

      await registration.test(
        "Google linking requires a live enrolled customer through callback",
        async (google) => {
          registrationPeer++;
          const input = account("google-link-customer");
          const second = account("google-link-conflict");
          await assertRegistered(await signup(input));
          await assertRegistered(await signup(second));
          const { rows } = await usersWithEmail(input.email);
          const { rows: other } = await usersWithEmail(second.email);
          await exerciseGoogleLink(google, {
            pool: runtimePool,
            credentials: { email: input.email, password: input.password },
            userId: rows[0].id,
            other: {
              credentials: { email: second.email, password: second.password },
              userId: other[0].id,
            },
          });
        },
      );

      await registration.test(
        "registration limits requests before account creation",
        async () => {
          registrationPeer++;
          const input = account("limited-signup");
          const denied = { ...input, code: account("wrong-code").code };
          const burst = await Promise.all(
            Array.from({ length: 11 }, () => signup(denied)),
          );
          assert.deepEqual(
            burst.map(({ status }) => status).sort((a, b) => a - b),
            [...Array(10).fill(403), 429],
          );
          candidate = startCandidate();
          const limited = await signup(input);
          assert.equal(limited.status, 429);
          assert.equal(limited.headers.get("set-cookie"), null);
          const retryAfter = Number(limited.headers.get("Retry-After"));
          assert.ok(retryAfter > 0 && retryAfter <= 60);
          assert.equal((await usersWithEmail(input.email)).rowCount, 0);
        },
      );
    });
    const authPath = "/api/auth/sign-in/email";
    const staffPath = "/api/auth/staff/sign-in/email";
    const unusedTokens = new Set();
    let verificationCalls = 0;
    t.mock.method(globalThis, "fetch", async (input, options) => {
      assert.equal(
        String(input),
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      );
      const { secret, response } = JSON.parse(options.body);
      assert.equal(secret, config.TURNSTILE_SECRET_KEY);
      verificationCalls++;
      if (response === "offline") throw new Error("provider offline");
      return Response.json({
        success:
          unusedTokens.delete(response) ||
          ["wrong-host", "wrong-action"].includes(response),
        hostname:
          response === "wrong-host" ? "other.example" : "operator.example",
        action: response === "wrong-action" ? "signup" : "staff-login",
        "error-codes": ["timeout-or-duplicate"],
      });
    });
    const login = (path, account, options) =>
      request(path, {
        method: "POST",
        body: {
          email: account.PROVISION_EMAIL,
          password: account.PROVISION_PASSWORD,
        },
        ...options,
      });
    const rejectedLogin = async (status, code, token) => {
      peer++;
      const response = await login(staffPath, accounts.admin, {
        origin: "https://operator.example",
        captchaToken: token,
      });
      assert.equal(response.status, status);
      assert.equal((await response.json()).code, code);
      assert.equal(response.headers.get("set-cookie"), null);
    };
    await rejectedLogin(400, "MISSING_RESPONSE");
    assert.equal(verificationCalls, 0);
    for (const token of ["invalid", "wrong-host", "wrong-action"]) {
      await rejectedLogin(403, "VERIFICATION_FAILED", token);
    }
    await rejectedLogin(500, "UNKNOWN_ERROR", "offline");
    peer++;
    const unverifiedStaff = await login(authPath, accounts.admin, {
      expoOrigin: "shopsure://",
    });
    assert.equal(unverifiedStaff.status, 401);
    assert.equal(
      (await unverifiedStaff.json()).code,
      "INVALID_EMAIL_OR_PASSWORD",
    );
    assert.equal(unverifiedStaff.headers.get("set-cookie"), null);

    const cookies = {};
    for (const [role, account] of Object.entries(accounts)) {
      peer++;
      const staff = role !== "customer";
      if (staff) unusedTokens.add(role);
      const response = await login(
        staff ? staffPath : authPath,
        account,
        staff
          ? { origin: "https://operator.example", captchaToken: role }
          : { expoOrigin: "shopsure://" },
      );
      assert.equal(response.status, 200);
      assert.ok(
        response.headers
          .getSetCookie()
          .some((value) => value.startsWith("shopsure.session_token=")),
      );
      cookies[role] = response.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");
    }
    assert.equal(unusedTokens.size, 0);
    await rejectedLogin(403, "VERIFICATION_FAILED", "admin");
    const {
      customer,
      admin,
      superadmin,
      retailer,
      pickup_operator: operator,
    } = cookies;
    const handoff = "/api/auth/staff/handoff";
    for (const [cookie, source, destination] of [
      [superadmin, "https://operator.example", "https://control.example"],
      [admin, "https://control.example", "https://operator.example"],
    ]) {
      peer++;
      const state = randomUUID();
      const issue = (origin, session = cookie) =>
        request(handoff, {
          method: "POST",
          origin,
          cookie: session,
          body: { state },
        });
      assert.equal((await issue(destination)).status, 403);
      assert.equal((await issue(source, customer)).status, 403);
      const issued = await issue(source);
      assert.equal(issued.status, 200);
      const { code } = await issued.json();
      const redeem = (origin, body = { state, code }) =>
        request(`${handoff}/redeem`, { method: "POST", origin, body });
      assert.equal((await redeem(source)).status, 400);
      assert.equal(
        (await redeem(destination, { state: randomUUID(), code })).status,
        400,
      );
      const attempts = await Promise.all([
        redeem(destination),
        redeem(destination),
      ]);
      assert.deepEqual(
        attempts.map((response) => response.status).sort(),
        [200, 400],
      );
      const redeemed = attempts.find((response) => response.ok);
      assert.deepEqual(await redeemed.json(), { ok: true });
      const transferredCookie = redeemed.headers
        .getSetCookie()
        .find((value) => value.startsWith("shopsure.session_token="));
      assert.ok(transferredCookie);
      assert.equal(transferredCookie.split(";")[0], cookie.split(";")[0]);
    }
    const accountPath = "/api/staff/account";
    const operatorOrigin = "https://operator.example";
    const readAccount = (cookie, origin = operatorOrigin) =>
      request(accountPath, { cookie, origin });
    assert.equal((await readAccount(undefined)).status, 401);
    assert.equal((await readAccount(customer)).status, 403);
    assert.equal(
      (await readAccount(admin, "https://control.example")).status,
      403,
    );
    const profile = await (await readAccount(admin)).json();
    assert.deepEqual(Object.keys(profile).sort(), [
      "email",
      "name",
      "role",
      "session",
    ]);
    assert.equal(profile.email, accounts.admin.PROVISION_EMAIL);
    assert.equal(profile.role, "admin");
    assert.deepEqual(Object.keys(profile.session).sort(), [
      "expiresAt",
      "startedAt",
    ]);
    const patchProfile = (body) =>
      request(accountPath, {
        method: "POST",
        cookie: admin,
        origin: operatorOrigin,
        body,
      });
    assert.equal(
      (
        await patchProfile({
          name: "Changes only the name",
          role: "superadmin",
        })
      ).status,
      400,
    );
    assert.equal((await patchProfile({ name: "  " })).status, 400);
    const saved = await patchProfile({
      name: "  Updated demonstration name  ",
    });
    assert.equal(saved.status, 200);
    assert.deepEqual(await saved.json(), {
      name: "Updated demonstration name",
    });
    assert.equal(
      (await (await readAccount(admin)).json()).name,
      "Updated demonstration name",
    );
    peer++;
    unusedTokens.add("second-admin-session");
    const second = await login(staffPath, accounts.admin, {
      origin: "https://operator.example",
      captchaToken: "second-admin-session",
    });
    assert.equal(second.status, 200);
    const secondCookie = second.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    const revoke = await request(`${accountPath}/sign-out-others`, {
      method: "POST",
      cookie: admin,
      origin: operatorOrigin,
      body: {},
    });
    assert.equal(revoke.status, 200);
    assert.equal(
      (await request("/api/me", { cookie: secondCookie })).status,
      401,
    );
    assert.equal((await request("/api/me", { cookie: admin })).status, 200);
    assert.equal((await request("/api/me", { cookie: operator })).status, 200);
    assert.deepEqual(
      await (await request("/api/me", { cookie: customer })).json(),
      { role: "customer", profile_edit: true },
    );
    const saveCustomerName = (cookie, body) =>
      request("/api/account/profile", { method: "POST", cookie, body });
    assert.equal(
      (await saveCustomerName(undefined, { name: "Fixture" })).status,
      401,
    );
    assert.equal(
      (await saveCustomerName(admin, { name: "Fixture" })).status,
      403,
    );
    assert.equal(
      (await saveCustomerName(customer, { name: "Fixture", role: "admin" }))
        .status,
      400,
    );
    const customerProfile = await saveCustomerName(customer, {
      name: "  Customer profile fixture  ",
    });
    assert.equal(customerProfile.status, 200);
    assert.deepEqual(await customerProfile.json(), {
      name: "Customer profile fixture",
    });
    const identityProfile = await request("/api/auth/get-session", {
      cookie: customer,
    });
    assert.equal(
      (await identityProfile.json()).user.name,
      "Customer profile fixture",
    );
    assert.equal((await request("/api/admin/audit")).status, 401);
    for (const path of ["/api/admin/retailers", "/api/admin/pickup-sites"]) {
      assert.equal((await request(path)).status, 401);
      assert.equal((await request(path, { cookie: operator })).status, 403);
      const directory = await request(path, { cookie: admin });
      assert.equal(directory.status, 200);
      assert.ok((await directory.json()).length > 0);
    }
    assert.equal(
      (await request("/api/admin/access-summary", { cookie: admin })).status,
      403,
    );
    const assignments = await request("/api/admin/access-summary", {
      cookie: superadmin,
    });
    assert.equal(assignments.status, 200);
    assert.ok(
      (await assignments.json()).some(
        (row) => row.id === "admin" && row.assignments > 0,
      ),
    );
    const sampleRetailer = "d3200000-0000-4000-8000-000000000001";
    await pool.query(
      "insert into shopsure.retailers (id,display_name) values ($1,$2)",
      [sampleRetailer, "Sample | Original"],
    );
    const rename = (
      cookie,
      name,
      expectedName = "Sample | Original",
      id = sampleRetailer,
    ) =>
      request(`/api/admin/retailers/${id}/name`, {
        method: "POST",
        cookie,
        body: { name, expectedName },
      });
    assert.equal((await rename(undefined, "Unauthenticated")).status, 401);
    assert.equal((await rename(operator, "Forbidden")).status, 403);
    assert.equal((await rename(admin, "  ")).status, 400);
    assert.equal(
      (
        await rename(
          admin,
          "Blocked",
          "ShopSure demo retailer",
          "d0000000-0000-4000-8000-000000000001",
        )
      ).status,
      404,
    );
    const attempts = await Promise.all([
      rename(admin, "Alpha"),
      rename(superadmin, "Beta"),
    ]);
    assert.deepEqual(
      attempts.map((response) => response.status).sort(),
      [200, 409],
    );
    const winningName = (await attempts.find((response) => response.ok).json())
      .display_name;
    assert.equal(
      (await rename(superadmin, winningName.slice("Sample | ".length))).status,
      200,
    );
    for (const cookie of [admin, superadmin]) {
      const directory = await (
        await request("/api/admin/retailers", { cookie })
      ).json();
      const saved = directory.find((row) => row.id === sampleRetailer);
      assert.equal(saved.display_name, winningName);
      assert.equal(saved.name_editable, true);
    }
    const { rows: events } = await pool.query(
      "select actor_id from shopsure.audit where action='sample_retailer_renamed' and subject_id=$1",
      [sampleRetailer],
    );
    assert.equal(events.length, 1);
    assert.ok(events[0].actor_id);
    const longest = "x".repeat(72);
    assert.equal((await rename(admin, longest, winningName)).status, 200);
    assert.equal(
      (await rename(admin, "Short again", `Sample | ${longest}`)).status,
      200,
    );
    assert.equal(
      (await rename(admin, "x".repeat(73), "Sample | Short again")).status,
      400,
    );
    const sampleProduct = "d3300000-0000-4000-8000-000000000001";
    const sampleVariant = "d3400000-0000-4000-8000-000000000011";
    const demoSite = "d3100000-0000-4000-8000-000000000001";
    await pool.query(
      "insert into shopsure.pickup_sites (id,name) values ($1,'Sample Avondale')",
      [demoSite],
    );
    await pool.query(
      "update shopsure.retailers set pickup_site_id=$2 where id=$1",
      [sampleRetailer, demoSite],
    );
    await pool.query(
      "insert into shopsure.products (id,retailer_id,name,requires_size,base_minor,markup_minor) values ($1,$2,'Sample | Test tee',true,1000,200)",
      [sampleProduct, sampleRetailer],
    );
    await pool.query(
      "insert into shopsure.variants (id,product_id,size,stock) values ($1,$2,'S',1)",
      [sampleVariant, sampleProduct],
    );
    const demoPath = "/api/admin/demo-orders";
    const demoRequest = (cookie, body) =>
      request(demoPath, { method: "POST", cookie, body });
    const demoInput = {
      key: randomUUID(),
      variantId: sampleVariant,
      quantity: 1,
    };
    assert.equal((await request(demoPath)).status, 401);
    assert.equal((await demoRequest(operator, demoInput)).status, 403);
    assert.equal(
      (await demoRequest(admin, { ...demoInput, total_minor: 1 })).status,
      400,
    );
    assert.equal(
      (
        await demoRequest(admin, {
          ...demoInput,
          variantId: "d0000000-0000-4000-8000-000000000003",
        })
      ).status,
      409,
    );
    const rivalInput = { ...demoInput, key: randomUUID() };
    const outcomes = await Promise.all([
      demoRequest(admin, demoInput),
      demoRequest(superadmin, rivalInput),
    ]);
    assert.deepEqual(
      outcomes.map((result) => result.status).sort(),
      [201, 409],
    );
    const winner = outcomes.findIndex((result) => result.status === 201);
    const winningInput = [demoInput, rivalInput][winner];
    const demoOrder = await outcomes[winner].json();
    assert.deepEqual(
      await (await demoRequest(superadmin, winningInput)).json(),
      demoOrder,
    );
    const upperRetry = await demoRequest(admin, {
      ...winningInput,
      key: winningInput.key.toUpperCase(),
      variantId: sampleVariant.toUpperCase(),
    });
    assert.equal(upperRetry.status, 200);
    assert.deepEqual(await upperRetry.json(), demoOrder);
    assert.equal(
      (await demoRequest(admin, { ...winningInput, quantity: 2 })).status,
      409,
    );
    const advance = (action) =>
      request(`${demoPath}/${demoOrder.id}/stage`, {
        method: "POST",
        cookie: admin,
        body: { action },
      });
    assert.equal((await advance("ready")).status, 409);
    const issueCode = () =>
      request(`${demoPath}/${demoOrder.id}/collection-code`, {
        method: "POST",
        cookie: superadmin,
        body: {},
      });
    assert.equal((await issueCode()).status, 409);
    assert.equal((await advance("release")).status, 400);
    const demoPacks = await Promise.all([advance("pack"), advance("pack")]);
    assert.deepEqual(
      demoPacks.map((result) => result.status),
      [200, 200],
    );
    assert.equal((await advance("ready")).status, 200);
    const demoRows = await (
      await request(demoPath, { cookie: superadmin })
    ).json();
    assert.equal(
      demoRows.find((row) => row.id === demoOrder.id).stage,
      "ready_for_pickup",
    );
    assert.equal(
      demoRows.find((row) => row.id === demoOrder.id).unit_minor,
      1200,
    );
    assert.equal(
      (
        await pool.query("select stock from shopsure.variants where id=$1", [
          sampleVariant,
        ])
      ).rows[0].stock,
      0,
    );
    assert.equal(
      (
        await pool.query(
          "select count(*)::int as count from shopsure.orders where id=$1",
          [demoOrder.id],
        )
      ).rows[0].count,
      0,
    );
    const demoAudit = await pool.query(
      "select action from shopsure.audit where subject_id=$1 order by id",
      [demoOrder.id],
    );
    assert.deepEqual(
      demoAudit.rows.map(({ action }) => action),
      [
        "demo_order_created",
        "demo_order_packed",
        "demo_order_ready_for_pickup",
      ],
    );

    const newPickupPassword = randomBytes(24).toString("hex");
    const provisionPickup = (
      cookie,
      origin,
      body = { password: newPickupPassword },
    ) =>
      request("/api/admin/demo-pickup-operator", {
        method: "POST",
        cookie,
        origin,
        body,
      });
    const controlOrigin = "https://control.example";
    const operatorWorkspace = "https://operator.example";
    assert.equal((await provisionPickup(admin, controlOrigin)).status, 403);
    assert.equal(
      (await provisionPickup(superadmin, operatorWorkspace)).status,
      403,
    );
    assert.equal(
      (
        await provisionPickup(superadmin, controlOrigin, {
          password: newPickupPassword,
          role: "superadmin",
        })
      ).status,
      400,
    );
    const demoPickupEmail = "shopsure-demo-collection@example.invalid";
    if (rehearseRuntimeRole) {
      await t.test(
        "a failed pickup staff membership write rolls back Better Auth provisioning",
        async () => {
          const persistedCounts = async () =>
            (
              await pool.query(
                `select
                  (select count(*)::int from shopsure_auth."user" where email=$1) as identities,
                  (select count(*)::int from shopsure_auth.account) as credentials,
                  (select count(*)::int from shopsure_auth.session) as sessions,
                  (select count(*)::int from shopsure.memberships
                    where role='pickup_operator' and pickup_site_id=$2) as memberships,
                  (select count(*)::int from shopsure.audit
                    where action='account_provisioned_pickup_operator') as events`,
                [demoPickupEmail, demoSite],
              )
            ).rows[0];
          const before = await persistedCounts();
          assert.equal(before.identities, 0);
          await pool.query(
            `alter table shopsure.memberships add constraint pickup_provision_fixture_refuse_membership
             check (role <> 'pickup_operator' or pickup_site_id <> '${demoSite}') not valid`,
          );
          try {
            const failed = await provisionPickup(superadmin, controlOrigin);
            assert.equal(failed.status, 500);
            assert.equal((await failed.json()).code, "internal_error");
            assert.equal(failed.headers.get("set-cookie"), null);
            assert.deepEqual(await persistedCounts(), before);
          } finally {
            await pool.query(
              "alter table shopsure.memberships drop constraint pickup_provision_fixture_refuse_membership",
            );
          }
        },
      );
    }
    const provisioned = await provisionPickup(superadmin, controlOrigin);
    assert.equal(provisioned.status, 201);
    const { email, role: pickupRole } = await provisioned.json();
    assert.equal(email, demoPickupEmail);
    assert.equal(pickupRole, "pickup_operator");
    assert.equal(
      (await provisionPickup(superadmin, controlOrigin)).status,
      409,
    );
    const enrolled = (
      await pool.query(
        `select m.role,m.pickup_site_id,
          (select count(*)::int from shopsure.audit a where a.subject_id=u.id and a.action='account_provisioned_pickup_operator' and a.actor_id is not null) as audited
        from shopsure.memberships m join shopsure_auth."user" u on u.id=m.user_id where u.email=$1`,
        [email],
      )
    ).rows[0];
    assert.deepEqual(enrolled, {
      role: "pickup_operator",
      pickup_site_id: demoSite,
      audited: 1,
    });
    peer++;
    unusedTokens.add("demo-collection");
    const pickupLogin = await login(
      staffPath,
      { PROVISION_EMAIL: email, PROVISION_PASSWORD: newPickupPassword },
      {
        origin: operatorWorkspace,
        captchaToken: "demo-collection",
      },
    );
    assert.equal(pickupLogin.status, 200);
    const demoPickup = pickupLogin.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    assert.equal(
      (await request("/api/admin/retailers", { cookie: demoPickup })).status,
      403,
    );
    assert.equal((await request(demoPath, { cookie: demoPickup })).status, 403);
    const pickupPath = "/api/pickup/demo-orders";
    assert.equal((await request(pickupPath, { cookie: admin })).status, 403);
    assert.deepEqual(
      await (await request(pickupPath, { cookie: operator })).json(),
      [],
    );
    const scoped = await (
      await request(pickupPath, { cookie: demoPickup })
    ).json();
    assert.equal(scoped[0].id, demoOrder.id);
    const issued = await issueCode();
    assert.equal(issued.status, 200);
    const { code: demoCode, expiresAt } = await issued.json();
    const collect = (cookie, collectionCode = demoCode) =>
      request(`${pickupPath}/${demoOrder.id}/collect`, {
        method: "POST",
        cookie,
        body: { code: collectionCode },
      });
    assert.equal((await collect(admin)).status, 403);
    assert.equal((await collect(operator)).status, 404);
    assert.equal(
      (await collect(demoPickup, `${expiresAt}.${"0".repeat(32)}`)).status,
      403,
    );
    assert.equal(
      (
        await collect(
          demoPickup,
          demoCollectionCode(
            config.BETTER_AUTH_SECRET,
            demoOrder.id,
            expiresAt - 301,
          ),
        )
      ).status,
      403,
    );
    const releases = await Promise.all([
      collect(demoPickup),
      collect(demoPickup),
    ]);
    assert.deepEqual(
      releases.map((response) => response.status).sort(),
      [200, 409],
    );
    assert.equal((await collect(demoPickup)).status, 409);
    assert.equal((await issueCode()).status, 409);
    const collected = await (
      await request(demoPath, { cookie: superadmin })
    ).json();
    assert.equal(collected[0].stage, "collected");
    const proof = await pool.query(
      `select c.collected_at,count(a.id)::int as audited from shopsure.demo_order_collections c
       join shopsure.audit a on a.subject_id=c.order_id::text and a.actor_id=c.collected_by
       where c.order_id=$1 and a.action='demo_order_collected' group by c.collected_at`,
      [demoOrder.id],
    );
    assert.equal(proof.rows[0].audited, 1);
    assert.ok(proof.rows[0].collected_at);
    const cataloguePath = "/api/admin/sample-catalogue";
    const cataloguePrice = (
      cookie,
      baseMinor,
      expectedBaseMinor = 1000,
      id = sampleProduct,
    ) =>
      request(`${cataloguePath}/${id}/base-price`, {
        method: "POST",
        cookie,
        body: { baseMinor, expectedBaseMinor },
      });
    assert.equal(
      (await request(cataloguePath, { cookie: demoPickup })).status,
      403,
    );
    assert.equal((await cataloguePrice(demoPickup, 1400)).status, 403);
    assert.equal((await cataloguePrice(admin, 0)).status, 400);
    assert.equal(
      (
        await cataloguePrice(
          admin,
          1400,
          1000,
          "d0000000-0000-4000-8000-000000000002",
        )
      ).status,
      404,
    );
    const prices = await Promise.all([
      cataloguePrice(admin, 1400),
      cataloguePrice(superadmin, 1500),
    ]);
    assert.deepEqual(
      prices.map((response) => response.status).sort(),
      [200, 409],
    );
    const price = (await prices.find((response) => response.ok).json())
      .base_minor;
    assert.equal((await cataloguePrice(superadmin, price)).status, 200);
    for (const cookie of [admin, superadmin]) {
      const [sample] = await (await request(cataloguePath, { cookie })).json();
      assert.equal(sample.id, sampleProduct);
      assert.equal(sample.base_minor, price);
      assert.equal(sample.variants[0].stock, 0);
    }
    assert.equal(
      (
        await pool.query(
          "select unit_minor from shopsure.demo_orders where id=$1",
          [demoOrder.id],
        )
      ).rows[0].unit_minor,
      1200,
    );
    assert.equal(
      (
        await pool.query(
          "select count(*)::int as count from shopsure.audit where subject_id=$1 and action='sample_product_base_price_updated' and actor_id is not null",
          [sampleProduct],
        )
      ).rows[0].count,
      1,
    );
    assert.equal(
      (await request("/api/admin/audit", { cookie: customer })).status,
      403,
    );
    assert.equal(
      (await request("/api/catalogue", { origin: "https://untrusted.example" }))
        .status,
      403,
    );
    const changeSampleName = (
      cookie,
      name,
      expectedName = "Sample | Test product",
      id = sampleProduct,
    ) =>
      request(`${cataloguePath}/${id}/name`, {
        method: "POST",
        cookie,
        body: { name, expectedName },
      });
    const [beforeRename] = await (
      await request(cataloguePath, { cookie: admin })
    ).json();
    const names = await Promise.all([
      changeSampleName(admin, "Edited sample alpha", beforeRename.name),
      changeSampleName(superadmin, "Edited sample beta", beforeRename.name),
    ]);
    assert.deepEqual(
      names.map((response) => response.status).sort(),
      [200, 409],
    );
    assert.equal((await changeSampleName(demoPickup, "Forbidden")).status, 403);
    const invalidName = await changeSampleName(admin, "");
    assert.equal(invalidName.status, 400);
    const invalidNameBody = await invalidName.json();
    assert.equal(invalidNameBody.error, "invalid_input");
    assert.equal(invalidNameBody.code, "invalid_input");
    assert.equal(
      invalidNameBody.requestId,
      invalidName.headers.get("X-Request-ID"),
    );
    assert.match(invalidNameBody.fieldErrors.name, /1 to 80 characters/);
    assert.equal(
      (await names.find((response) => response.status === 409).json()).code,
      "sample_product_name_changed",
    );
    assert.equal(
      (
        await changeSampleName(
          admin,
          "Bad target",
          beforeRename.name,
          randomUUID(),
        )
      ).status,
      404,
    );
    const savedName = (await names.find((response) => response.ok).json()).name;
    assert.equal(
      (
        await changeSampleName(
          superadmin,
          savedName.slice(9),
          beforeRename.name,
        )
      ).status,
      200,
    );
    const countsAfterRename = await pool.query(
      `select p.name, (select count(*)::int from shopsure.audit where subject_id=p.id::text and action='sample_product_renamed') as audit_count,
        (select product_name from shopsure.demo_orders where id=$2) as order_name
        from shopsure.products p where p.id=$1`,
      [sampleProduct, demoOrder.id],
    );
    assert.deepEqual(countsAfterRename.rows[0], {
      name: savedName,
      audit_count: 1,
      order_name: beforeRename.name,
    });
    const [stockProduct] = await (
      await request(cataloguePath, { cookie: admin })
    ).json();
    const [initialVariant] = stockProduct.variants;
    const stockPath =
      cataloguePath +
      "/" +
      stockProduct.id +
      "/variants/" +
      initialVariant.id +
      "/stock";
    const changeStock = (
      cookie,
      stock,
      expectedVersion = initialVariant.stockVersion,
      reason = "recount",
    ) =>
      request(stockPath, {
        method: "POST",
        cookie,
        body: { stock, expectedVersion, reason },
      });
    assert.equal((await changeStock(demoPickup, 5)).status, 403);
    assert.equal((await changeStock(admin, -1)).status, 400);
    assert.equal(
      (await changeStock(admin, 5, initialVariant.stockVersion, "unrecognized"))
        .status,
      400,
    );
    const stockChanges = await Promise.all([
      changeStock(admin, 5),
      changeStock(superadmin, 7),
    ]);
    assert.deepEqual(
      stockChanges.map(({ status }) => status).sort(),
      [200, 409],
    );
    const savedStock = await stockChanges
      .find((response) => response.ok)
      .json();
    assert.notEqual(savedStock.stockVersion, initialVariant.stockVersion);
    assert.equal((await changeStock(admin, savedStock.stock)).status, 409);
    for (const cookie of [admin, superadmin]) {
      const [product] = await (await request(cataloguePath, { cookie })).json();
      assert.equal(product.variants[0].stock, savedStock.stock);
    }
    const {
      rows: [stockProof],
    } = await pool.query(
      "select stock, (select count(*)::int from shopsure.audit where subject_id=$1::text and action='sample_variant_stock_recount' and actor_id is not null) as audited from shopsure.variants where id=$1::uuid",
      [initialVariant.id],
    );
    assert.deepEqual(stockProof, { stock: savedStock.stock, audited: 1 });
    const [stockVsOrder, reserved] = await Promise.all([
      changeStock(admin, 9, savedStock.stockVersion, "delivery"),
      request("/api/admin/demo-orders", {
        method: "POST",
        cookie: admin,
        body: { key: randomUUID(), variantId: initialVariant.id, quantity: 1 },
      }),
    ]);
    assert.equal(reserved.status, 201);
    assert.ok([200, 409].includes(stockVsOrder.status));
    const {
      rows: [afterReservation],
    } = await pool.query("select stock from shopsure.variants where id=$1", [
      initialVariant.id,
    ]);
    assert.equal(
      afterReservation.stock,
      (stockVsOrder.ok ? 9 : savedStock.stock) - 1,
    );

    const healthPath = "/api/admin/system-health";
    assert.equal((await request(healthPath)).status, 401);
    assert.equal((await request(healthPath, { cookie: admin })).status, 403);
    const health = await (
      await request(healthPath, { cookie: superadmin })
    ).json();
    assert.equal(health.ready, true);
    assert.equal(health.database.migration, "011_product_size_guide.sql");
    assert.ok(health.database.latencyMs >= 0);
    assert.ok(Number(health.database.bytes) > 0);
    assert.ok(health.requests.clientErrors > 0);
    assert.equal(health.revision, null);
    const overviewPath = "/api/admin/overview";
    assert.equal((await request(overviewPath)).status, 401);
    assert.equal(
      (await request(overviewPath, { cookie: demoPickup })).status,
      403,
    );
    const firstOverview = await (
      await request(overviewPath, { cookie: admin })
    ).json();
    const otherOverview = await (
      await request(overviewPath, { cookie: superadmin })
    ).json();
    const { refreshedAt, ...firstCounts } = firstOverview;
    assert.ok(Number.isFinite(Date.parse(refreshedAt)));
    const { refreshedAt: otherTime, ...otherCounts } = otherOverview;
    assert.ok(Date.parse(otherTime) >= Date.parse(refreshedAt));
    assert.deepEqual(firstCounts, otherCounts);
    const {
      rows: [dbTotals],
    } = await pool.query(
      "select (select count(*)::int from shopsure.orders) as real, (select count(*)::int from shopsure.demo_orders) as demo",
    );
    assert.equal(firstOverview.realOrders, dbTotals.real);
    assert.equal(firstOverview.demoOrders.total, dbTotals.demo);
    assert.equal(firstOverview.demoOrders.collected, 1);
    assert.equal(firstOverview.demoOrders.readyForPickup, 0);
    const products = await request("/api/catalogue", {
      origin: "https://operator.example",
    });
    assert.equal(
      products.headers.get("access-control-allow-origin"),
      "https://operator.example",
    );
    const product = (await products.json()).find(
      (item) => item.name === "Demo cotton tee",
    );
    assert.equal(product.price_minor, 125);
    assert.ok(product.variants.every((variant) => variant.size));
    const firstPage = await (await request("/api/catalogue?limit=1")).json();
    assert.equal(firstPage.length, 1);
    const nextPage = await (
      await request("/api/catalogue?limit=1&after=" + firstPage[0].id)
    ).json();
    assert.ok(nextPage.every((row) => row.id > firstPage[0].id));
    const matches = await (await request("/api/catalogue?query=COTTON")).json();
    assert.ok(matches.some((row) => row.id === product.id));
    assert.equal((await request("/api/catalogue?query=c")).status, 400);
    assert.equal(
      (await request("/api/catalogue?query=" + "%20".repeat(80) + "tee"))
        .status,
      400,
    );
    assert.equal(
      (await request("/api/catalogue?query=tee&limit=25")).status,
      400,
    );
    assert.deepEqual(
      await (await request("/api/catalogue?query=cotton%25")).json(),
      [],
    );
    const blocker = await pool.connect();
    try {
      await blocker.query("begin");
      await blocker.query(
        "lock table shopsure.products in access exclusive mode",
      );
      const timedOut = await request("/api/catalogue?query=blocked%20search");
      assert.equal(timedOut.status, 503);
      assert.equal(timedOut.headers.get("Retry-After"), "1");
      assert.equal((await timedOut.json()).code, "search_timeout");
    } finally {
      await blocker.query("rollback");
      blocker.release();
    }
    assert.equal(
      (await request("/api/catalogue?query=blocked%20search")).status,
      200,
    );
    assert.equal((await request("/api/catalogue?limit=101")).status, 400);
    assert.equal(
      (await request("/api/catalogue/" + sampleProduct)).status,
      404,
    );
    assert.equal(
      (await (await request("/api/catalogue/" + product.id)).json()).id,
      product.id,
    );
    const imagePath = `/api/admin/products/${product.id}/image`;
    const upload = (cookie, body) =>
      app.request(imagePath, {
        method: "PUT",
        headers: {
          cookie,
          "content-type": "image/png",
          "x-shopsure-request": "1",
        },
        body,
      });
    const image = await sharp({
      create: { width: 4, height: 4, channels: 3, background: "black" },
    })
      .png()
      .toBuffer();
    assert.equal((await upload(customer, image)).status, 403);
    assert.equal((await upload(admin, Buffer.from("<svg/>"))).status, 415);
    const uploaded = await upload(admin, image);
    assert.equal(uploaded.status, 200);
    const { image_key } = await uploaded.json();
    const searchAfterUpload = await (
      await request("/api/catalogue?query=COTTON")
    ).json();
    assert.equal(
      searchAfterUpload.find((row) => row.id === product.id).image_key,
      image_key,
    );
    const setMarkup = (minor) =>
      request(`/api/admin/products/${product.id}/markup`, {
        method: "PUT",
        cookie: admin,
        body: { minor },
      });
    const { markup_minor: originalMarkup } = (
      await pool.query(
        "select markup_minor from shopsure.products where id=$1",
        [product.id],
      )
    ).rows[0];
    assert.equal((await setMarkup(originalMarkup + 25)).status, 200);
    const pageAfterMarkup = await (
      await request("/api/catalogue?limit=1")
    ).json();
    assert.equal(pageAfterMarkup[0].price_minor, 150);
    assert.equal((await setMarkup(originalMarkup)).status, 200);
    const media = await app.request(`/media/${image_key}/thumb`);
    assert.equal(media.status, 200);
    assert.equal(media.headers.get("content-type"), "image/webp");
    assert.equal(
      (await sharp(Buffer.from(await media.arrayBuffer())).metadata()).format,
      "webp",
    );
    const variantId = product.variants[0].id;
    const key = randomUUID();
    assert.equal(
      (
        await request("/api/cart", {
          method: "PUT",
          cookie: customer,
          body: { variantId, quantity: 1, price: 1 },
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request("/api/cart", {
          method: "PUT",
          cookie: customer,
          body: { variantId, quantity: 1 },
        })
      ).status,
      200,
    );
    const signInCustomer = async (account) => {
      peer++;
      const response = await login(authPath, account, {
        expoOrigin: "shopsure://",
      });
      assert.equal(response.status, 200);
      const { user } = await response.json();
      const cookie = response.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");
      return { id: user.id, cookie };
    };
    const secondSession = await signInCustomer(accounts.customer);
    assert.notEqual(secondSession.cookie, customer);
    const otherAccount = {
      ...credentials("customer"),
      PROVISION_EMAIL: `other-customer-${suffix}@example.com`,
    };
    run("provision", otherAccount);
    const otherCustomer = await signInCustomer(otherAccount);
    assert.notEqual(otherCustomer.id, secondSession.id);
    if (rehearseRuntimeRole) {
      await t.test(
        "cart RLS is fail-closed across reuse of one backend",
        async () => {
          const db = await runtimePool.connect();
          const readCartOwners = async () =>
            (
              await db.query(
                "select distinct customer_id from shopsure.cart_items",
              )
            ).rows.map(({ customer_id }) => customer_id);
          const setActor = (id) =>
            db.query("select set_config('shopsure.customer_id', $1, true)", [
              id,
            ]);
          try {
            assert.deepEqual(await readCartOwners(), []);
            await db.query("begin");
            await setActor(secondSession.id);
            assert.deepEqual(await readCartOwners(), [secondSession.id]);
            await db.query("commit");
            assert.deepEqual(await readCartOwners(), []);

            await db.query("begin");
            await setActor(otherCustomer.id);
            assert.deepEqual(await readCartOwners(), []);
            assert.equal(
              (await db.query("delete from shopsure.cart_items")).rowCount,
              0,
            );
            await assert.rejects(
              db.query(
                "insert into shopsure.cart_items(customer_id,variant_id,quantity) values ($1,$2,1)",
                [secondSession.id, variantId],
              ),
              { code: "42501" },
            );
            await db.query("rollback");
            assert.deepEqual(await readCartOwners(), []);
          } finally {
            db.release(true);
          }
        },
      );
      for (const cookie of [retailer, operator]) {
        assert.equal((await request("/api/cart", { cookie })).status, 403);
      }
    }
    for (const [cookie, quantity] of [
      [secondSession.cookie, [1]],
      [otherCustomer.cookie, []],
    ]) {
      const response = await request("/api/cart", { cookie });
      assert.equal(response.status, 200);
      assert.deepEqual(
        (await response.json()).map((line) => line.quantity),
        quantity,
      );
    }
    const removePreviouslySeenLine = (cookie) =>
      request("/api/cart", {
        method: "PUT",
        cookie,
        body: { variantId, quantity: 0 },
        expectedCartQuantity: "1",
      });
    const concurrentCartWrites = await Promise.all([
      removePreviouslySeenLine(customer),
      removePreviouslySeenLine(secondSession.cookie),
    ]);
    assert.deepEqual(
      concurrentCartWrites.map(({ status }) => status).sort(),
      [200, 409],
    );
    assert.equal(
      (await concurrentCartWrites.find(({ status }) => status === 409).json())
        .code,
      "cart_quantity_changed",
    );
    const afterConcurrentWrites = await request("/api/cart", {
      cookie: customer,
    });
    assert.deepEqual(await afterConcurrentWrites.json(), []);
    const removed = await pool.query(
      "select quantity from shopsure.cart_items where variant_id=$1",
      [variantId],
    );
    assert.deepEqual(removed.rows, []);
    assert.equal(
      (
        await request("/api/cart", {
          method: "PUT",
          cookie: customer,
          body: { variantId, quantity: 1 },
          expectedCartQuantity: "0",
        })
      ).status,
      200,
    );
    const previewPath = "/api/checkout/preview";
    assert.equal((await request(previewPath)).status, 401);
    assert.equal(
      (await request(previewPath, { cookie: retailer })).status,
      403,
    );
    const emptyPreview = await request(previewPath, {
      cookie: otherCustomer.cookie,
    });
    assert.equal(emptyPreview.status, 409);
    assert.equal((await emptyPreview.json()).code, "cart_empty");
    assert.equal(
      (await request(previewPath + "?subtotal_minor=1", { cookie: customer }))
        .status,
      400,
    );
    const previewState = async () =>
      (
        await pool.query(
          `select v.stock,
             (select count(*)::int from shopsure.orders) as orders,
             (select sum(quantity)::int from shopsure.cart_items where variant_id=v.id) as quantity
           from shopsure.variants v where v.id=$1`,
          [variantId],
        )
      ).rows[0];
    const beforePreview = await previewState();
    const preview = await request(previewPath, { cookie: customer });
    assert.equal(preview.status, 200);
    assert.equal(preview.headers.get("cache-control"), "private, no-store");
    const {
      rows: [pickup],
    } = await pool.query(
      `select s.id,s.name from shopsure.variants v join shopsure.products p on p.id=v.product_id
       join shopsure.retailers r on r.id=p.retailer_id join shopsure.pickup_sites s on s.id=r.pickup_site_id
       where v.id=$1`,
      [variantId],
    );
    assert.deepEqual(await preview.json(), {
      currency: "USD",
      subtotal_minor: 125,
      pickup_site: pickup,
      items: [
        {
          variant_id: variantId,
          image_key,
          name: product.name,
          size: product.variants[0].size,
          quantity: 1,
          unit_minor: 125,
        },
      ],
    });
    assert.deepEqual(await previewState(), beforePreview);
    await pool.query("update shopsure.variants set stock=0 where id=$1", [
      variantId,
    ]);
    try {
      const unavailable = await request(previewPath, { cookie: customer });
      assert.equal(unavailable.status, 409);
      assert.equal((await unavailable.json()).code, "variant_unavailable");
    } finally {
      await pool.query("update shopsure.variants set stock=$2 where id=$1", [
        variantId,
        beforePreview.stock,
      ]);
    }
    const checkout = () =>
      request("/api/checkout", {
        method: "POST",
        cookie: customer,
        body: { key },
      });
    const paymentGate = createApp({
      config: { ...config, NODE_ENV: "production", UPLOAD_ROOT: uploadRoot },
      pool: runtimePool,
      log: () => {},
      fetcher: () => {
        throw new Error("Provider processing must stay disabled");
      },
    });
    const orderCountBefore = await pool.query(
      "select count(*) from shopsure.orders",
    );
    for (const [path, body] of [
      ["/api/checkout", { key }],
      ["/api/orders/" + randomUUID() + "/payment", {}],
      ["/api/payments/paynow/callback", {}],
    ]) {
      const response = await paymentGate.request(path, {
        method: "POST",
        headers: {
          cookie: customer,
          "content-type": "application/json",
          "x-shopsure-request": "1",
        },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, 503);
      assert.equal((await response.json()).code, "sandbox_unavailable");
    }
    assert.equal(counter, 0);
    assert.deepEqual(
      (await pool.query("select count(*) from shopsure.orders")).rows,
      orderCountBefore.rows,
    );
    assert.deepEqual(
      (
        await pool.query(
          "select customer_id, quantity from shopsure.cart_items where variant_id=$1",
          [variantId],
        )
      ).rows,
      [{ customer_id: secondSession.id, quantity: 1 }],
    );
    const beforeTamperedCheckout = await previewState();
    for (const fields of [
      { total_minor: 1 },
      { amount: "0.01" },
      { currency: "ZWG" },
    ]) {
      const rejected = await request("/api/checkout", {
        method: "POST",
        cookie: customer,
        body: { key, ...fields },
      });
      assert.equal(rejected.status, 400);
      assert.equal((await rejected.json()).code, "invalid_input");
      assert.equal(counter, 0);
      assert.deepEqual(await previewState(), beforeTamperedCheckout);
    }
    const created = await checkout();
    assert.equal(created.status, 201);
    const order = await created.json();
    assert.equal(order.total_minor, 125);
    assert.equal(order.payment_url, browserUrl);
    assert.equal((await (await checkout()).json()).id, order.id);
    assert.equal(counter, 1);
    assert.deepEqual(
      await (
        await request("/api/orders", { cookie: retailer })
      )
        .json()
        .then((orders) => orders.filter((item) => item.id === order.id)),
      [],
    );
    const callback = (body) =>
      request("/api/payments/paynow/callback", {
        method: "POST",
        body,
        type: "application/x-www-form-urlencoded",
      });
    assert.equal((await callback("reference=" + order.id)).status, 400);
    providerStatus = "Paid";
    const rejectedCallback = await paymentGate.request(
      "/api/payments/paynow/callback",
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: update(),
      },
    );
    assert.equal(rejectedCallback.status, 503);
    assert.deepEqual(
      (
        await pool.query("select status from shopsure.orders where id=$1", [
          order.id,
        ])
      ).rows,
      [{ status: "awaiting_payment" }],
    );
    assert.equal((await callback(update())).status, 204);
    assert.equal((await callback(update())).status, 204);
    const orders = await (
      await request("/api/orders", { cookie: retailer })
    ).json();
    assert.equal(orders.find((item) => item.id === order.id).status, "paid");
    assert.doesNotMatch(
      JSON.stringify(orders),
      /@example\.com|customer_id|retailer_id|merchant/,
    );
    const fulfill = (cookie, body) =>
      request(`/api/orders/${order.id}/fulfillment`, {
        method: "POST",
        cookie,
        body,
      });
    assert.equal((await fulfill(customer, { action: "pack" })).status, 403);
    assert.equal((await fulfill(retailer, { action: "pack" })).status, 200);
    assert.equal((await fulfill(operator, { action: "ready" })).status, 200);
    assert.equal(
      (await fulfill(operator, { action: "release", code: "0000000000000000" }))
        .status,
      403,
    );
    const otherOrders = await request("/api/orders", {
      cookie: otherCustomer.cookie,
    });
    assert.equal(otherOrders.status, 200);
    assert.deepEqual(await otherOrders.json(), []);
    const detailPath = `/api/orders/${order.id}`;
    const ownDetail = await request(detailPath, { cookie: customer });
    assert.equal(ownDetail.status, 200);
    assert.equal(ownDetail.headers.get("cache-control"), "private, no-store");
    const details = await ownDetail.json();
    assert.equal(details.id, order.id);
    assert.equal(details.status, "ready_for_pickup");
    assert.equal(details.total_minor, order.total_minor);
    assert.deepEqual(
      details.items,
      orders.find((item) => item.id === order.id).items,
    );
    assert.deepEqual(Object.keys(details).sort(), [
      "created_at",
      "id",
      "items",
      "status",
      "total_minor",
    ]);
    const unrelatedDetail = await request(detailPath, {
      cookie: otherCustomer.cookie,
    });
    const missingDetail = await request(`/api/orders/${randomUUID()}`, {
      cookie: otherCustomer.cookie,
    });
    for (const response of [unrelatedDetail, missingDetail]) {
      assert.equal(response.status, 404);
      assert.equal((await response.json()).code, "order_not_found");
    }
    assert.equal((await request(detailPath, { cookie: retailer })).status, 403);
    assert.equal((await request(detailPath)).status, 401);
    assert.equal(
      (await request("/api/orders/invalid", { cookie: customer })).status,
      400,
    );
    const customerPickupPath = `/api/orders/${order.id}/pickup`;
    assert.equal(
      (await request(customerPickupPath, { cookie: otherCustomer.cookie }))
        .status,
      404,
    );
    const ownPickup = await request(customerPickupPath, { cookie: customer });
    assert.equal(ownPickup.status, 200);
    const { code } = await ownPickup.json();
    const release = await Promise.all([
      fulfill(operator, { action: "release", code }),
      fulfill(operator, { action: "release", code }),
    ]);
    assert.deepEqual(
      release.map((result) => result.status),
      [200, 200],
    );
    assert.equal(
      (await request(customerPickupPath, { cookie: customer })).status,
      404,
    );
    const audit = (
      await (await request("/api/admin/audit", { cookie: admin })).json()
    ).filter((event) => event.subject_id === order.id);
    for (const action of [
      "checkout_created",
      "payment_confirmed",
      "order_packed",
      "order_ready_for_pickup",
      "order_released",
    ]) {
      assert.equal(audit.filter((event) => event.action === action).length, 1);
    }
    const auditPath = "/api/admin/audit";
    const expectedAudit = (
      await pool.query(
        "select id, actor_id, action, subject_id, occurred_at from shopsure.audit where subject_id=$1 order by id desc",
        [order.id],
      )
    ).rows.map((row) => ({
      ...row,
      occurred_at: row.occurred_at.toISOString(),
    }));
    const auditUrl = (options) =>
      auditPath + "?" + new URLSearchParams({ subject: order.id, ...options });
    const firstAuditPage = await request(auditUrl({ limit: 2 }), {
      cookie: admin,
    });
    assert.equal(firstAuditPage.status, 200);
    assert.equal(
      firstAuditPage.headers.get("cache-control"),
      "private, no-store",
    );
    assert.deepEqual(await firstAuditPage.json(), expectedAudit.slice(0, 2));
    const secondAuditPage = await request(
      auditUrl({ before: expectedAudit[1].id, limit: 2 }),
      { cookie: superadmin },
    );
    assert.deepEqual(await secondAuditPage.json(), expectedAudit.slice(2, 4));
    const packed = expectedAudit.find((row) => row.action === "order_packed");
    assert.deepEqual(
      await (
        await request(
          auditUrl({ actor: packed.actor_id, action: packed.action }),
          { cookie: admin },
        )
      ).json(),
      [packed],
    );
    assert.deepEqual(
      await (
        await request(auditUrl({ since: "2200-01-01T00:00:00Z" }), {
          cookie: admin,
        })
      ).json(),
      [],
    );
    assert.equal(
      (await request(auditUrl({ limit: 2 }), { cookie: retailer })).status,
      403,
    );
    for (const query of [
      "limit=101",
      "before=9223372036854775808",
      "before=invalid",
      "actor=%00",
      "since=tomorrow",
      "role=admin",
    ]) {
      assert.equal(
        (await request(auditPath + "?" + query, { cookie: admin })).status,
        400,
      );
    }
    const signedOut = await request("/api/auth/sign-out", {
      method: "POST",
      cookie: customer,
      expoOrigin: "shopsure://",
      body: { disableRedirect: true },
    });
    assert.equal(signedOut.status, 200);
    assert.equal((await signedOut.json()).success, true);
    assert.equal((await request("/api/me", { cookie: customer })).status, 401);
    const staffAccessPath = "/api/admin/staff-access";
    const readScopedAssignments = (cookie, origin = controlOrigin) =>
      request(staffAccessPath, { cookie, origin });
    assert.equal((await readScopedAssignments(null)).status, 401);
    assert.equal((await readScopedAssignments(admin)).status, 403);
    assert.equal(
      (await readScopedAssignments(superadmin, config.staffOrigins.operator))
        .status,
      403,
    );
    const staff = await (await readScopedAssignments(superadmin)).json();
    assert.ok(
      staff.assignments.every(({ role }) =>
        ["retailer", "pickup_operator"].includes(role),
      ),
    );
    assert.doesNotMatch(JSON.stringify(staff), /@example\.com|token|password/);
    const candidate = staff.assignments.find(({ role }) => role === "retailer");
    const centre = staff.centres[0];
    const staffWrite = (id, body, cookie = superadmin) =>
      request(staffAccessPath + "/" + id, {
        cookie,
        origin: controlOrigin,
        method: "POST",
        body,
      });
    const assignmentUpdate = {
      role: "pickup_operator",
      scopeId: centre.id,
      expectedVersion: candidate.version,
    };
    assert.equal(
      (await staffWrite(candidate.id, assignmentUpdate, admin)).status,
      403,
    );
    assert.equal(
      (
        await staffWrite(candidate.id, {
          ...assignmentUpdate,
          role: "superadmin",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await staffWrite(candidate.id, {
          ...assignmentUpdate,
          scopeId: randomUUID(),
        })
      ).status,
      422,
    );
    assert.equal((await request("/api/me", { cookie: retailer })).status, 200);
    const accessChange = await staffWrite(candidate.id, assignmentUpdate);
    assert.equal(accessChange.status, 200);
    const reassigned = await accessChange.json();
    assert.notEqual(reassigned.version, candidate.version);
    assert.equal(
      (await staffWrite(candidate.id, assignmentUpdate)).status,
      409,
    );
    assert.equal((await request("/api/me", { cookie: retailer })).status, 401);
    const {
      rows: [assignment],
    } = await pool.query(
      "select role,pickup_site_id,retailer_id from shopsure.memberships where user_id=$1",
      [candidate.id],
    );
    assert.deepEqual(assignment, {
      role: "pickup_operator",
      pickup_site_id: centre.id,
      retailer_id: null,
    });
    assert.deepEqual(
      await (
        await staffWrite(candidate.id, {
          role: "revoke",
          expectedVersion: reassigned.version,
        })
      ).json(),
      { id: candidate.id, revoked: true },
    );
    assert.equal(
      (await staffWrite(candidate.id, assignmentUpdate)).status,
      404,
    );
    const {
      rows: [accessProof],
    } = await pool.query(
      "select (select count(*)::int from shopsure.memberships where user_id=$1) as assignments, (select count(*)::int from shopsure.audit where subject_id=$1 and action in ('staff_assignment_updated','staff_access_revoked') and actor_id is not null) as events",
      [candidate.id],
    );
    assert.deepEqual(accessProof, { assignments: 0, events: 2 });
    assert.equal((await request("/api/me", { cookie: admin })).status, 200);
    assert.equal(
      (await request("/api/me", { cookie: superadmin })).status,
      200,
    );
    assert.equal((await request("/health/ready")).status, 200);
    if (rehearseRuntimeRole) {
      for (const tool of [
        "pilot-checkout",
        "pilot-fulfilment",
        "pilot-fulfilment-search",
        "pilot-staff-invitations",
        "exchange-rate-grants",
      ]) {
        await pool.query(
          await readFile(
            new URL(`../tools/${tool}.sql`, import.meta.url),
            "utf8",
          ),
        );
      }
      const pilotSettings = {
        PAYNOW_MODE: "disabled",
        PILOT_CHECKOUT_ENABLED: "true",
      };
      const pilotApp = createApp({
        config: { ...config, ...pilotSettings, UPLOAD_ROOT: uploadRoot },
        pool: runtimePool,
        log: () => {},
        peerIp: () => `10.${subnet[0]}.${subnet[1]}.${peer}`,
        fetcher: () => {
          throw new Error("Pilot checkout must never reach Paynow");
        },
      });
      const post = (path, cookie, body, targetApp = pilotApp) =>
        request("/api/checkout/pilot/" + path, {
          method: "POST",
          cookie,
          body,
          targetApp,
        });
      const pickupDetails = {
        method: "pickup",
        recipient: "Fixture Customer",
        phone: "+263 771 234 567",
      };
      const quote = async (cookie, details, shipping, items, targetApp) => {
        const response = await post("quote", cookie, details, targetApp);
        assert.equal(response.status, 200);
        assert.equal(
          response.headers.get("cache-control"),
          "private, no-store",
        );
        const result = await response.json();
        assert.equal(result.shipping_minor, shipping);
        assert.equal(result.total_minor, result.subtotal_minor + shipping);
        assert.equal(result.currency, "USD");
        if (items) assert.deepEqual(result.items, items);
        return {
          details,
          quote_id: result.quote_id,
          expires_at: result.expires_at,
          quote_signature: result.quote_signature,
          idempotency_key: randomUUID(),
        };
      };
      const wrongCentreId = randomUUID();
      await pool.query(
        "insert into shopsure.pickup_sites (id,name) values ($1,'Other pilot centre')",
        [wrongCentreId],
      );
      const nativeOperator = (siteId) => ({
        ...credentials("pickup_operator"),
        PROVISION_EMAIL: `pilot-${siteId}@example.com`,
        PROVISION_PICKUP_SITE_ID: siteId,
      });
      const nativeCourier = (label) => ({
        ...credentials("deliverer"),
        PROVISION_NAME: label,
        PROVISION_EMAIL: `${label}-${suffix}@example.com`,
      });
      const signInPilotStaff = async (account) => {
        run("provision", { ...account, ...pilotSettings });
        peer++;
        const options = { expoOrigin: "shopsure://" };
        assert.equal((await login(authPath, account, options)).status, 401);
        peer++;
        const response = await login(authPath, account, {
          ...options,
          targetApp: pilotApp,
        });
        assert.equal(response.status, 200, await response.clone().text());
        const { user } = await response.json();
        const cookie = response.headers
          .getSetCookie()
          .map((value) => value.split(";")[0])
          .join("; ");
        assert.ok(cookie.includes("shopsure.session_token="));
        const session = await request("/api/me", {
          cookie,
          targetApp: pilotApp,
        });
        assert.equal(session.status, 200);
        assert.deepEqual(await session.json(), {
          role: account.PROVISION_ROLE,
          pilot_fulfilment: true,
        });
        return { id: user.id, cookie };
      };
      const courier = await signInPilotStaff(nativeCourier("courier"));
      const otherCourier = await signInPilotStaff(
        nativeCourier("other-courier"),
      );
      const centre = await signInPilotStaff(nativeOperator(pickup.id));
      const wrongCentreAccount = nativeOperator(wrongCentreId);
      const wrongCentre = await signInPilotStaff(wrongCentreAccount);
      await t.test(
        "staff can manage an unused pickup centre without closing an assigned centre",
        async () => {
          const path = "/api/pilot/centres";
          const call = (url, cookie, body) =>
            request(url, {
              cookie,
              targetApp: pilotApp,
              ...(body && { method: "POST", body }),
            });
          assert.equal((await call(path, courier.cookie)).status, 403);
          const key = randomUUID();
          const input = { key, name: "Fixture pilot centre" };
          const create = await call(path, admin, input);
          assert.equal(create.status, 201);
          assert.deepEqual(await create.json(), {
            id: key,
            name: input.name,
            active: true,
          });
          assert.equal((await call(path, admin, input)).status, 200);
          const rename = {
            name: "Renamed fixture centre",
            active: true,
            expected: { name: input.name, active: true },
          };
          assert.equal(
            (await call(path + "/" + key, superadmin, rename)).status,
            200,
          );
          assert.equal(
            (
              await call(path + "/" + key, admin, {
                ...rename,
                name: "Stale attempt",
              })
            ).status,
            409,
          );
          const close = {
            name: rename.name,
            active: false,
            expected: { name: rename.name, active: true },
          };
          assert.equal(
            (await call(path + "/" + key, admin, close)).status,
            200,
          );
          const activeDirectory = await call("/api/admin/pickup-sites", admin);
          assert.ok(
            !(await activeDirectory.json()).some(({ id }) => id === key),
          );
          const assigned = await call(path + "/" + pickup.id, admin, {
            name: pickup.name,
            active: false,
            expected: { name: pickup.name, active: true },
          });
          assert.equal(assigned.status, 409);
          assert.equal((await assigned.json()).code, "pickup_site_in_use");
          const reopen = {
            name: rename.name,
            active: true,
            expected: { name: rename.name, active: false },
          };
          assert.equal(
            (await call(path + "/" + key, admin, reopen)).status,
            200,
          );
          const { rows } = await pool.query(
            "select name,pilot_open from shopsure.pickup_sites where id=$1",
            [key],
          );
          assert.deepEqual(rows, [{ name: rename.name, pilot_open: true }]);
          const { rows: events } = await pool.query(
            "select action from shopsure.audit where subject_id=$1 order by id",
            [key],
          );
          assert.deepEqual(
            events.map(({ action }) => action),
            [
              "pickup_site_created",
              "pickup_site_renamed",
              "pickup_site_deactivated",
              "pickup_site_reactivated",
            ],
          );
        },
      );

      const fulfilment = "/api/pilot/fulfilment";
      const pilotCall = (url, options) =>
        request(url, { ...options, targetApp: pilotApp });
      const pilotHandoffs = (id) => {
        const path = `${fulfilment}/${id}`;
        const list = async (cookie) => {
          const response = await pilotCall(fulfilment, { cookie });
          assert.equal(response.status, 200);
          assert.equal(
            response.headers.get("cache-control"),
            "private, no-store",
          );
          return response.json();
        };
        const listedOrder = async (cookie) =>
          (await list(cookie)).orders.find((order) => order.id === id);
        const advance = (cookie, action, fields) =>
          pilotCall(path, {
            method: "POST",
            cookie,
            body: { action, ...fields },
          });
        const pickupCode = (cookie) => pilotCall(`${path}/code`, { cookie });
        return { list, listedOrder, advance, pickupCode };
      };
      const assertAdvance = async (response, order) => {
        assert.equal(response.status, 200, await response.clone().text());
        assert.deepEqual(await response.json(), order);
      };
      const pickupProjection = ({ id, items }, status, courierId = null) => ({
        id,
        status: `pilot_${status}`,
        method: "pickup",
        items,
        centre_id: pickup.id,
        centre_name: pickup.name,
        courier_id: courierId,
      });

      await t.test(
        "no-money checkout requires an owned, current quote and reserves once",
        async (checkoutTest) => {
          const { cookie: pilotCustomer } = await signInCustomer(
            accounts.customer,
          );
          await pool.query(
            "insert into shopsure.pilot_delivery_rates(pickup_site_id,town_key,shipping_minor) values ($1,'gweru',325)",
            [pickup.id],
          );
          await pool.query("update shopsure.variants set stock=1 where id=$1", [
            variantId,
          ]);
          const delivery = {
            method: "delivery",
            recipient: "Fixture Customer",
            phone: "+263 771 234 567",
            address: {
              street: "12 Fixture Street",
              area: "Fixture Area",
              town: "Gweru",
            },
          };
          assert.equal(
            (await post("quote", pilotCustomer, delivery, paymentGate)).status,
            404,
          );
          assert.equal((await post("quote", admin, delivery)).status, 403);
          assert.equal(
            (
              await post("quote", pilotCustomer, {
                ...delivery,
                address: undefined,
              })
            ).status,
            400,
          );
          assert.equal(
            (
              await post("quote", pilotCustomer, {
                ...delivery,
                shipping_minor: 0,
              })
            ).status,
            400,
          );
          for (const cookie of [pilotCustomer, otherCustomer.cookie]) {
            const added = await request("/api/cart", {
              method: "PUT",
              cookie,
              body: { variantId, quantity: 1 },
            });
            assert.equal(added.status, 200);
          }
          assert.equal(
            (
              await post("quote", pilotCustomer, {
                ...delivery,
                address: { ...delivery.address, town: "Unconfigured" },
              })
            ).status,
            409,
          );
          const input = await quote(pilotCustomer, delivery, 325);
          const wrongOwner = await post("confirm", otherCustomer.cookie, input);
          assert.equal(wrongOwner.status, 409);
          assert.equal((await wrongOwner.json()).code, "pilot_quote_changed");
          const expired = await post("confirm", pilotCustomer, {
            ...input,
            expires_at: 1,
          });
          assert.equal(expired.status, 409);
          assert.equal((await expired.json()).code, "pilot_quote_expired");
          await pool.query(
            await readFile(
              new URL("../tools/pilot-distance-rates.sql", import.meta.url),
              "utf8",
            ),
          );
          await pool.query(
            `update shopsure.pilot_delivery_rates
             set distance_m=100000, per_km_milli_minor=2900, base_minor=60, minimum_minor=100
             where pickup_site_id=$1`,
            [pickup.id],
          );
          const distanceQuote = await post("quote", pilotCustomer, delivery);
          assert.equal(distanceQuote.status, 200);
          const distanceResult = await distanceQuote.json();
          assert.equal(distanceResult.delivery_distance_m, 100000);
          assert.equal(distanceResult.shipping_minor, 350);
          const stale = await post("confirm", pilotCustomer, input);
          assert.equal(stale.status, 409);
          assert.equal((await stale.json()).code, "pilot_quote_changed");

          await pool.query(
            await readFile(
              new URL(
                "../tools/pilot-delivery-area-rates.sql",
                import.meta.url,
              ),
              "utf8",
            ),
          );
          const townTariff = await quote(pilotCustomer, delivery, 350);
          await pool.query(
            `insert into shopsure.pilot_delivery_area_rates
               (pickup_site_id,town_key,area_key,shipping_minor,distance_m,per_km_milli_minor,base_minor,minimum_minor)
             values ($1,'gweru','fixture area',325,10000,2900,60,100)`,
            [pickup.id],
          );
          const areaOffer = await post("quote", pilotCustomer, delivery);
          assert.equal(areaOffer.status, 200);
          const areaResult = await areaOffer.json();
          assert.equal(areaResult.delivery_distance_m, 10000);
          assert.equal(areaResult.shipping_minor, 100);
          await quote(
            pilotCustomer,
            {
              ...delivery,
              address: { ...delivery.address, area: "Another Area" },
            },
            350,
          );
          const staleTown = await post("confirm", pilotCustomer, townTariff);
          assert.equal(staleTown.status, 409);
          assert.equal((await staleTown.json()).code, "pilot_quote_changed");

          const attempts = [
            [pilotCustomer, await quote(pilotCustomer, delivery, 100)],
            [
              otherCustomer.cookie,
              await quote(otherCustomer.cookie, pickupDetails, 0),
            ],
          ];
          const responses = await Promise.all(
            attempts.map(([cookie, body]) => post("confirm", cookie, body)),
          );
          assert.deepEqual(
            responses.map(({ status }) => status).sort(),
            [201, 409],
          );
          const winner = responses.findIndex(({ status }) => status === 201);
          const saved = await responses[winner].json();
          const [winnerCookie, winnerInput] = attempts[winner];
          assert.equal(saved.mode, "no_money_pilot");
          const ownerDetail = await request("/api/orders/" + saved.id, {
            cookie: winnerCookie,
            targetApp: pilotApp,
          });
          assert.equal(ownerDetail.status, 200);
          const ownerOrder = await ownerDetail.json();
          assert.equal(ownerOrder.status, "pilot_confirmed");
          assert.equal(ownerOrder.total_minor, saved.total_minor);
          assert.equal(ownerOrder.recipient, undefined);
          const otherCookie = attempts[1 - winner][0];
          assert.equal(
            (
              await request("/api/orders/" + saved.id, {
                cookie: otherCookie,
                targetApp: pilotApp,
              })
            ).status,
            404,
          );
          for (const [cookie, seesOrder] of [
            [winnerCookie, true],
            [otherCookie, false],
          ]) {
            const history = await request("/api/orders", {
              cookie,
              targetApp: pilotApp,
            });
            assert.equal(history.status, 200);
            assert.equal(
              (await history.json()).some(({ id }) => id === saved.id),
              seesOrder,
            );
          }
          const retry = await post("confirm", winnerCookie, winnerInput);
          assert.equal(retry.status, 200);
          assert.deepEqual(await retry.json(), saved);
          assert.equal(
            (
              await post("confirm", winnerCookie, {
                ...winnerInput,
                idempotency_key: randomUUID(),
              })
            ).status,
            409,
          );
          assert.equal(
            (
              await post("confirm", winnerCookie, {
                ...winnerInput,
                details: { ...winnerInput.details, recipient: "Changed" },
              })
            ).status,
            409,
          );
          const proof = await pool.query(
            `select stock, (select count(*)::int from shopsure.pilot_orders) as orders,
             (select count(*)::int from shopsure.audit where action='pilot_order_confirmed') as events
           from shopsure.variants where id=$1`,
            [variantId],
          );
          assert.deepEqual(proof.rows, [{ stock: 0, orders: 1, events: 1 }]);
          const cancel = (cookie) =>
            request("/api/orders/" + saved.id + "/pilot-cancel", {
              method: "POST",
              cookie,
              body: {},
              targetApp: pilotApp,
            });
          assert.equal((await cancel(otherCookie)).status, 404);
          const cancellations = await Promise.all([
            cancel(winnerCookie),
            cancel(winnerCookie),
          ]);
          for (const result of cancellations) {
            assert.equal(result.status, 200);
            assert.deepEqual(await result.json(), {
              id: saved.id,
              status: "pilot_canceled",
            });
          }
          const afterCancellation = await request("/api/orders/" + saved.id, {
            cookie: winnerCookie,
            targetApp: pilotApp,
          });
          assert.deepEqual(await afterCancellation.json(), {
            ...ownerOrder,
            status: "pilot_canceled",
          });
          const release = await pool.query(
            `select stock, (select count(*)::int from shopsure.audit
              where subject_id=$2 and action='pilot_order_canceled') as cancellations
              from shopsure.variants where id=$1`,
            [variantId, saved.id],
          );
          assert.deepEqual(release.rows, [{ stock: 1, cancellations: 1 }]);
          const canceledRetry = await post(
            "confirm",
            winnerCookie,
            winnerInput,
          );
          assert.equal(canceledRetry.status, 409);
          assert.equal(
            (await canceledRetry.json()).code,
            "pilot_order_canceled",
          );
          assert.deepEqual(
            (await runtimePool.query("select id from shopsure.pilot_orders"))
              .rows,
            [],
          );

          await checkoutTest.test(
            "pilot pickup moves through scoped handoffs and releases once",
            async () => {
              assert.equal(
                (
                  await request("/api/cart", {
                    method: "PUT",
                    cookie: pilotCustomer,
                    body: { variantId, quantity: 1 },
                  })
                ).status,
                200,
              );
              const confirmation = await post(
                "confirm",
                pilotCustomer,
                await quote(pilotCustomer, pickupDetails, 0),
              );
              assert.equal(confirmation.status, 201);
              const { id, items } = await confirmation.json();
              const privateRecord = async () =>
                (
                  await pool.query(
                    "select * from shopsure.pilot_orders where id=$1",
                    [id],
                  )
                ).rows;
              const originalRecord = await privateRecord();
              assert.deepEqual(
                originalRecord[0].snapshot.recipient,
                pickupDetails,
              );
              const expected = (status, courierId) =>
                pickupProjection({ id, items }, status, courierId);
              const { list, listedOrder, advance, pickupCode } =
                pilotHandoffs(id);

              assert.equal(
                (await request(fulfilment, { cookie: admin })).status,
                404,
              );
              assert.equal((await pilotCall(fulfilment)).status, 401);
              assert.equal(
                (await pilotCall(fulfilment, { cookie: pilotCustomer })).status,
                403,
              );
              assert.equal((await advance(pilotCustomer, "pack")).status, 403);
              for (const cookie of [courier.cookie, operator]) {
                assert.equal(
                  (await pilotCall("/api/admin/audit?limit=1", { cookie }))
                    .status,
                  403,
                );
              }
              for (const cookie of [admin, superadmin]) {
                const board = await list(cookie);
                assert.deepEqual(
                  board.orders.find((order) => order.id === id),
                  expected("confirmed"),
                );
                assert.deepEqual(board.couriers, [
                  { id: courier.id, name: "courier" },
                  { id: otherCourier.id, name: "other-courier" },
                ]);
              }
              assert.deepEqual(await list(courier.cookie), {
                orders: [],
                couriers: [],
              });
              assert.equal(
                (await advance(courier.cookie, "dispatch")).status,
                404,
              );
              assert.equal((await pickupCode(pilotCustomer)).status, 409);
              assert.equal(
                (await advance(admin, "assign", { courier_id: courier.id }))
                  .status,
                409,
              );
              await assertAdvance(
                await advance(admin, "pack"),
                expected("packed"),
              );
              assert.equal(
                (
                  await pilotCall(`/api/orders/${id}/pilot-cancel`, {
                    method: "POST",
                    cookie: pilotCustomer,
                    body: {},
                  })
                ).status,
                409,
              );
              assert.equal(
                (
                  await advance(admin, "assign", {
                    courier_id: otherCustomer.id,
                  })
                ).status,
                409,
              );
              for (const cookie of [
                pilotCustomer,
                courier.cookie,
                centre.cookie,
                wrongCentre.cookie,
              ]) {
                assert.equal(
                  (await advance(cookie, "assign", { courier_id: courier.id }))
                    .status,
                  403,
                );
              }
              assert.deepEqual(await listedOrder(admin), expected("packed"));
              await assertAdvance(
                await advance(superadmin, "assign", { courier_id: courier.id }),
                expected("assigned", courier.id),
              );
              assert.deepEqual(
                await listedOrder(courier.cookie),
                expected("assigned", courier.id),
              );
              assert.equal(await listedOrder(centre.cookie), undefined);
              assert.equal(await listedOrder(otherCourier.cookie), undefined);
              assert.equal(
                (await advance(otherCourier.cookie, "dispatch")).status,
                404,
              );
              assert.equal((await advance(admin, "dispatch")).status, 403);
              await assertAdvance(
                await advance(courier.cookie, "dispatch"),
                expected("in_transit", courier.id),
              );
              assert.deepEqual(
                await listedOrder(centre.cookie),
                expected("in_transit", courier.id),
              );
              assert.equal(await listedOrder(wrongCentre.cookie), undefined);
              assert.equal(
                (await advance(wrongCentre.cookie, "receive")).status,
                404,
              );
              assert.equal((await pickupCode(pilotCustomer)).status, 409);
              await assertAdvance(
                await advance(centre.cookie, "receive"),
                expected("ready_for_pickup", courier.id),
              );

              assert.equal(
                (await pickupCode(otherCustomer.cookie)).status,
                404,
              );
              assert.equal((await pickupCode(centre.cookie)).status, 403);
              const codeResponse = await pickupCode(pilotCustomer);
              assert.equal(codeResponse.status, 200);
              assert.equal(
                codeResponse.headers.get("cache-control"),
                "private, no-store",
              );
              const { code } = await codeResponse.json();
              assert.match(code, /^[0-9a-f]{16}$/i);
              const alternatePath = "/api/pilot/fulfilment/" + id.toUpperCase();
              const alternateCode = await pilotCall(alternatePath + "/code", {
                cookie: pilotCustomer,
              });
              assert.deepEqual(await alternateCode.json(), { code });
              const wrongCode = `${code[0] === "0" ? "1" : "0"}${code.slice(1)}`;
              assert.equal(
                (await advance(wrongCentre.cookie, "release", { code })).status,
                404,
              );
              assert.equal(
                (await advance(courier.cookie, "release", { code })).status,
                403,
              );
              const rejectWrongCode = async (state) => {
                const invalid = await advance(centre.cookie, "release", {
                  code: wrongCode,
                });
                assert.equal(invalid.status, 409);
                assert.equal(
                  (await invalid.json()).code,
                  "invalid_pickup_code",
                );
                assert.deepEqual(
                  await listedOrder(centre.cookie),
                  expected(state, courier.id),
                );
              };
              await rejectWrongCode("ready_for_pickup");
              const releases = await Promise.all([
                advance(centre.cookie, "release", { code }),
                pilotCall(alternatePath, {
                  method: "POST",
                  cookie: centre.cookie,
                  body: { action: "release", code },
                }),
              ]);
              for (const response of releases) {
                await assertAdvance(response, expected("released", courier.id));
              }
              await rejectWrongCode("released");

              const detail = await pilotCall(`/api/orders/${id}`, {
                cookie: pilotCustomer,
              });
              assert.equal(detail.status, 200);
              const ownerOrder = await detail.json();
              assert.equal(ownerOrder.status, "pilot_released");
              const history = await pilotCall("/api/orders", {
                cookie: pilotCustomer,
              });
              assert.equal(history.status, 200);
              assert.deepEqual(
                (await history.json()).find((order) => order.id === id),
                ownerOrder,
              );
              assert.equal((await pickupCode(pilotCustomer)).status, 409);
              assert.deepEqual(await privateRecord(), originalRecord);
              const { rows: events } = await pool.query(
                "select action,actor_id from shopsure.audit where subject_id=$1 order by id",
                [id],
              );
              assert.deepEqual(
                events.map(({ action }) => action),
                [
                  "pilot_order_confirmed",
                  "pilot_order_packed",
                  "pilot_order_assigned",
                  "pilot_order_in_transit",
                  "pilot_order_ready_for_pickup",
                  "pilot_order_released",
                ],
              );
              assert.equal(events.at(-1).actor_id, centre.id);

              for (const [actorId, visible] of [
                [undefined, false],
                [events[1].actor_id, true],
                [courier.id, true],
                [otherCourier.id, false],
                [centre.id, true],
                [wrongCentre.id, false],
              ]) {
                await transaction(runtimePool, async (db) => {
                  if (actorId) {
                    await db.query(
                      "select set_config('shopsure.fulfilment_actor_id',$1,true)",
                      [actorId],
                    );
                  }
                  const projection = await db.query(
                    "select id from shopsure.pilot_pickups where id=$1",
                    [id],
                  );
                  assert.deepEqual(projection.rows, visible ? [{ id }] : []);
                  const snapshot = await db.query(
                    "select snapshot from shopsure.pilot_orders where id=$1",
                    [id],
                  );
                  assert.deepEqual(snapshot.rows, []);
                });
              }
            },
          );

          await checkoutTest.test(
            "assigned courier delivers a no-money order with the owner's code",
            async () => {
              await pool.query(
                "update shopsure.variants set stock=1 where id=$1",
                [variantId],
              );
              const added = await pilotCall("/api/cart", {
                method: "PUT",
                cookie: pilotCustomer,
                body: { variantId, quantity: 1 },
              });
              assert.equal(added.status, 200);
              const confirm = await post(
                "confirm",
                pilotCustomer,
                await quote(pilotCustomer, delivery, 100),
              );
              assert.equal(confirm.status, 201, await confirm.clone().text());
              const order = await confirm.json();
              const { advance, listedOrder, pickupCode } = pilotHandoffs(
                order.id,
              );
              assert.equal((await pickupCode(pilotCustomer)).status, 409);
              assert.equal((await advance(admin, "pack")).status, 200);
              assert.equal(
                (await advance(admin, "assign", { courier_id: courier.id }))
                  .status,
                200,
              );
              assert.equal(
                (await listedOrder(courier.cookie)).destination,
                undefined,
              );
              assert.equal(
                (await advance(courier.cookie, "dispatch")).status,
                200,
              );
              const active = await listedOrder(courier.cookie);
              assert.equal(active.method, "delivery");
              assert.deepEqual(active.destination, delivery.address);
              assert.equal(active.recipient, undefined);
              assert.equal(await listedOrder(otherCourier.cookie), undefined);
              assert.equal(await listedOrder(centre.cookie), undefined);
              assert.equal((await listedOrder(admin)).destination, undefined);
              const staffPage = `${fulfilment}?paged=1`;
              for (const cookie of [
                pilotCustomer,
                courier.cookie,
                centre.cookie,
              ]) {
                assert.equal(
                  (await pilotCall(staffPage, { cookie })).status,
                  403,
                );
              }
              assert.equal((await pilotCall(staffPage)).status, 401);
              for (const cookie of [admin, superadmin]) {
                const session = await pilotCall("/api/me", { cookie });
                assert.equal(session.status, 200);
                assert.equal(
                  (await session.json()).pilot_fulfilment_search,
                  true,
                );
                const response = await pilotCall(
                  `${staffPage}&status=pilot_in_transit&reference=${order.id.toUpperCase()}`,
                  { cookie },
                );
                assert.equal(response.status, 200);
                assert.equal(
                  response.headers.get("cache-control"),
                  "private, no-store",
                );
                assert.deepEqual(await response.json(), {
                  orders: [
                    {
                      id: order.id,
                      status: "pilot_in_transit",
                      method: "delivery",
                      items: order.items,
                      centre_id: null,
                      centre_name: null,
                      courier_id: courier.id,
                    },
                  ],
                  couriers: [
                    { id: courier.id, name: "courier" },
                    { id: otherCourier.id, name: "other-courier" },
                  ],
                  next_cursor: null,
                });
              }
              const wrongStatus = await pilotCall(
                `${staffPage}&status=pilot_packed&reference=${order.id}`,
                { cookie: admin },
              );
              assert.equal(wrongStatus.status, 200);
              assert.deepEqual((await wrongStatus.json()).orders, []);
              for (const path of [
                `${staffPage}&status=in_transit`,
                `${staffPage}&reference=1234567`,
                `${staffPage}&reference=1234567g`,
                `${staffPage}&reference=123456789`,
                `${staffPage}&after=12345678`,
                `${staffPage}&unknown=1`,
                `${staffPage}&status=pilot_in_transit&status=pilot_packed`,
                `${fulfilment}?status=pilot_in_transit`,
              ]) {
                const invalid = await pilotCall(path, { cookie: admin });
                assert.equal(invalid.status, 400, path);
                assert.equal((await invalid.json()).code, "invalid_input");
              }
              assert.equal(
                (await pickupCode(otherCustomer.cookie)).status,
                404,
              );
              const credential = await pickupCode(pilotCustomer);
              assert.equal(credential.status, 200);
              const { code } = await credential.json();
              assert.equal(
                (await advance(otherCourier.cookie, "deliver", { code }))
                  .status,
                404,
              );
              assert.equal(
                (await advance(centre.cookie, "release", { code })).status,
                404,
              );
              const wrongCode = (code[0] === "0" ? "1" : "0") + code.slice(1);
              assert.equal(
                (await advance(courier.cookie, "deliver", { code: wrongCode }))
                  .status,
                409,
              );
              const completed = await Promise.all([
                advance(courier.cookie, "deliver", { code }),
                advance(courier.cookie, "deliver", { code }),
              ]);
              for (const response of completed)
                assert.equal(response.status, 200);
              assert.equal(
                (await listedOrder(courier.cookie)).destination,
                undefined,
              );
              assert.equal((await pickupCode(pilotCustomer)).status, 409);
              const detail = await pilotCall("/api/orders/" + order.id, {
                cookie: pilotCustomer,
              });
              const receipt = await detail.json();
              assert.equal(receipt.status, "pilot_delivered");
              assert.deepEqual(receipt.items, order.items);
              const { rows } = await pool.query(
                "select count(*)::int as count from shopsure.audit where subject_id=$1 and action='pilot_order_delivered'",
                [order.id],
              );
              assert.deepEqual(rows, [{ count: 1 }]);
            },
          );
        },
      );
      await t.test(
        "staff fulfilment search returns stable bounded UUID pages",
        async () => {
          const ids = Array.from(
            { length: 27 },
            (_, index) =>
              "a1840000-0000-4000-8000-" + String(index + 1).padStart(12, "0"),
          );
          const fixtureIds = [...ids, "b1840000-0000-4000-8000-000000000026"];
          // Clone one synthetic pickup's customer and items to exercise page
          // boundaries independently from stock and fulfilment transitions.
          const inserted = await pool.query(
            `with template as (
              select o.customer_id,o.snapshot,p.centre_id,p.items
              from shopsure.pilot_orders o join shopsure.pilot_pickups p using (id)
              where p.method='pickup' and p.status='pilot_released'
              order by o.id limit 1
            ), fixture_orders as (
              insert into shopsure.pilot_orders
                (id,customer_id,checkout_key,quote_id,quote_expires_at,quote_signature,snapshot)
              select id,customer_id,id,id,0,'fulfilment page fixture',snapshot
              from unnest($1::uuid[]) as ids(id) cross join template
              returning id,customer_id
            )
            insert into shopsure.pilot_pickups
              (id,customer_id,centre_id,items,status)
            select id,customer_id,centre_id,items,'pilot_packed'
            from fixture_orders cross join (
              select centre_id,items from template
            ) as pickup`,
            [fixtureIds],
          );
          try {
            assert.equal(inserted.rowCount, fixtureIds.length);
            const path = `${fulfilment}?paged=1&status=pilot_packed&reference=A1840000`;
            const page = async (after) => {
              const response = await pilotCall(
                after ? `${path}&after=${after}` : path,
                { cookie: admin },
              );
              assert.equal(response.status, 200);
              const result = await response.json();
              assert.ok(
                result.orders.every((order) => order.status === "pilot_packed"),
              );
              return {
                ids: result.orders.map((order) => order.id),
                cursor: result.next_cursor,
              };
            };
            const first = await page();
            assert.deepEqual(first, { ids: ids.slice(0, 25), cursor: ids[24] });
            const moved = await pool.query(
              "update shopsure.pilot_pickups set status='pilot_confirmed' where id=$1",
              [first.cursor],
            );
            assert.equal(moved.rowCount, 1);
            assert.deepEqual(await page(first.cursor), {
              ids: ids.slice(25),
              cursor: null,
            });
            assert.deepEqual(await page(ids.at(-1)), {
              ids: [],
              cursor: null,
            });
            const exact = await pilotCall(
              `${fulfilment}?paged=1&reference=${ids[26].toUpperCase()}`,
              { cookie: admin },
            );
            assert.equal(exact.status, 200);
            const result = await exact.json();
            assert.deepEqual(
              result.orders.map(({ id }) => id),
              [ids[26]],
            );
            assert.equal(result.next_cursor, null);
          } finally {
            await transaction(pool, async (db) => {
              await db.query(
                "delete from shopsure.pilot_pickups where id=any($1::uuid[])",
                [fixtureIds],
              );
              await db.query(
                "delete from shopsure.pilot_orders where id=any($1::uuid[])",
                [fixtureIds],
              );
            });
          }
        },
      );
      await t.test(
        "retailer approval keeps verification images private and preserves shopping",
        async (onboardingTest) => {
          for (const tool of ["pilot-retailer", "pilot-retailer-queue"]) {
            await pool.query(
              await readFile(
                new URL(`../tools/${tool}.sql`, import.meta.url),
                "utf8",
              ),
            );
          }
          assert.equal(enrolledCustomers.length, 2);
          const applicant = await signInCustomer(enrolledCustomers[0]);
          const rejectedApplicant = await signInCustomer(enrolledCustomers[1]);
          assert.equal(applicant.id, enrolledCustomers[0].userId);
          assert.equal(rejectedApplicant.id, enrolledCustomers[1].userId);
          const { cookie: applicantCookie } = applicant;
          const retailerApp = createApp({
            config: {
              ...config,
              PILOT_RETAILER_ENABLED: "true",
              UPLOAD_ROOT: uploadRoot,
            },
            pool: runtimePool,
            log: () => {},
          });
          const call = (path, options) =>
            request(path, { targetApp: retailerApp, ...options });
          const applicantPath = "/api/retailer/application";
          const studioPath = "/api/retailer/studio/access";
          const staffPath = "/api/admin/retailer-applications";
          const fields = {
            shop_name: "Fixture Shop",
            legal_name: "Fixture Applicant",
            adult: true,
            consent: true,
          };
          await onboardingTest.test(
            "business evidence is required, scoped and retained until expiry",
            async () => {
              await pool.query(
                await readFile(
                  new URL(
                    "../tools/pilot-retailer-business-documents.sql",
                    import.meta.url,
                  ),
                  "utf8",
                ),
              );
              const evidenceApp = createApp({
                config: {
                  ...config,
                  PILOT_RETAILER_ENABLED: "true",
                  PILOT_RETAILER_BUSINESS_DOCUMENTS: "true",
                  PILOT_RETAILER_REQUIRE_BUSINESS_DOCUMENTS: "true",
                  UPLOAD_ROOT: uploadRoot,
                },
                pool: runtimePool,
                log: () => {},
              });
              const evidenceCall = (path, options) =>
                request(path, { targetApp: evidenceApp, ...options });
              const cookie = otherCustomer.cookie;
              const put = (path, body, type) =>
                evidenceCall(path, { cookie, method: "PUT", type, body });
              const retentionPath = staffPath + "/retention";
              const draftResponse = await put(applicantPath, {
                ...fields,
                business_name: "Fixture Trading (Private) Limited",
              });
              assert.equal(draftResponse.status, 200);
              const draft = await draftResponse.json();

              try {
                const upload = async (
                  kind,
                  record,
                  bytes = image,
                  mime = "image/png",
                ) => {
                  const response = await put(
                    `${applicantPath}/${kind}/${record.revision}`,
                    bytes,
                    mime,
                  );
                  assert.equal(response.status, 200);
                  return response.json();
                };
                const submitDraft = (record) =>
                  evidenceCall(applicantPath + "/submit", {
                    cookie,
                    method: "POST",
                    body: { revision: record.revision },
                  });
                const identityPhoto = await upload("document", draft);
                const registration = await upload(
                  "business-registration",
                  identityPhoto,
                );
                assert.equal((await submitDraft(registration)).status, 409);
                const evidence = await upload(
                  "business-operating",
                  registration,
                );
                assert.equal(evidence.has_business_registration, true);
                assert.equal(evidence.has_business_operating_document, true);
                const renameResponse = await put(applicantPath, {
                  ...fields,
                  business_name: "Fixture Retail (Private) Limited",
                  revision: evidence.revision,
                });
                assert.equal(renameResponse.status, 200);
                const renamed = await renameResponse.json();
                assert.equal(renamed.has_business_registration, false);
                assert.equal(renamed.has_business_operating_document, false);
                assert.equal((await submitDraft(renamed)).status, 409);

                const pdf = Buffer.from("%PDF-1.7\n%%EOF\n");
                assert.equal(
                  (
                    await put(
                      `${applicantPath}/business-registration/${renamed.revision}`,
                      Buffer.from("<html>Fixture</html>"),
                      "application/pdf",
                    )
                  ).status,
                  415,
                );
                const replacementRegistration = await upload(
                  "business-registration",
                  renamed,
                  pdf,
                  "application/pdf",
                );
                const replacementEvidence = await upload(
                  "business-operating",
                  replacementRegistration,
                );
                const submitted = await submitDraft(replacementEvidence);
                assert.equal(submitted.status, 200);
                const { revision } = await submitted.json();
                const decisionPath = `${staffPath}/${draft.id}/decision`;
                const businessPath = `${staffPath}/${draft.id}/business-registration`;
                assert.equal(
                  (await evidenceCall(businessPath, { cookie })).status,
                  403,
                );
                assert.equal(
                  (await evidenceCall(businessPath, { cookie: admin })).status,
                  200,
                );

                const approval = await evidenceCall(decisionPath, {
                  cookie: admin,
                  method: "POST",
                  body: {
                    revision,
                    status: "approved",
                    pickup_site_id: randomUUID(),
                  },
                });
                assert.equal(approval.status, 409);
                assert.equal(
                  (await approval.json()).code,
                  "business_document_review_required",
                );
                assert.equal(
                  (
                    await evidenceCall(decisionPath, {
                      cookie: admin,
                      method: "POST",
                      body: {
                        revision,
                        status: "rejected",
                        reason: "Fixture denial",
                      },
                    })
                  ).status,
                  200,
                );

                const policyResponse = await evidenceCall(retentionPath, {
                  cookie: admin,
                });
                assert.equal(policyResponse.status, 200);
                const policy = await policyResponse.json();
                assert.equal(policy.days, 90);
                assert.equal(
                  (await evidenceCall(retentionPath, { cookie })).status,
                  403,
                );
                const retained = await evidenceCall(businessPath, {
                  cookie: admin,
                });
                assert.equal(retained.status, 200);
                assert.equal(
                  retained.headers.get("content-type"),
                  "application/pdf",
                );
                assert.equal(
                  retained.headers.get("content-disposition"),
                  'attachment; filename="business-registration.pdf"',
                );
                assert.deepEqual(
                  Buffer.from(await retained.arrayBuffer()),
                  pdf,
                );
                assert.equal(
                  retained.headers.get("cache-control"),
                  "private, no-store",
                );
                const identityPath = `${staffPath}/${draft.id}/document`;
                assert.equal(
                  (await evidenceCall(identityPath, { cookie: admin })).status,
                  200,
                );
                await pool.query(
                  "update shopsure.retailer_applications set evidence_ended_at=now()-interval '91 days' where id=$1",
                  [draft.id],
                );
                assert.equal(
                  (await evidenceCall(businessPath, { cookie: admin })).status,
                  404,
                );
                assert.equal(
                  (await evidenceCall(identityPath, { cookie: admin })).status,
                  404,
                );
                const edit = await evidenceCall(retentionPath, {
                  cookie: admin,
                  method: "POST",
                  body: { days: 89, revision: policy.revision },
                });
                assert.equal(edit.status, 200);
                assert.equal((await edit.json()).days, 89);
                assert.equal(
                  (
                    await evidenceCall(retentionPath, {
                      cookie: admin,
                      method: "POST",
                      body: { days: 90, revision: policy.revision },
                    })
                  ).status,
                  409,
                );
              } finally {
                await pool.query(
                  "delete from shopsure.retailer_applications where id=$1",
                  [draft.id],
                );
                await pool.query(
                  "update shopsure.retailer_evidence_policy set days=90,revision=gen_random_uuid() where id=1",
                );
              }
            },
          );

          const save = (body, cookie = applicantCookie) =>
            call(applicantPath, { method: "PUT", cookie, body });
          assert.equal(
            await call(applicantPath, { cookie: applicantCookie }).then((r) =>
              r.json(),
            ),
            null,
          );
          assert.equal(
            (await call(studioPath, { cookie: applicantCookie })).status,
            403,
          );
          assert.equal((await save({ ...fields, adult: false })).status, 400);
          assert.equal(
            (await save({ ...fields, status: "approved" })).status,
            400,
          );
          const draftResponse = await save(fields);
          assert.equal(draftResponse.status, 200);
          const draft = await draftResponse.json();
          assert.equal(draft.status, "draft");
          const saved = await call(applicantPath, { cookie: applicantCookie });
          assert.equal(saved.status, 200);
          assert.deepEqual(await saved.json(), draft);
          const repeatedDraft = await save(fields);
          assert.equal(repeatedDraft.status, 200);
          assert.deepEqual(await repeatedDraft.json(), draft);
          assert.equal(
            (await save({ ...fields, shop_name: "Different fixture shop" }))
              .status,
            409,
          );
          const submit = (revision, cookie = applicantCookie) =>
            call(applicantPath + "/submit", {
              method: "POST",
              cookie,
              body: { revision },
            });
          assert.equal((await submit(draft.revision)).status, 409);
          const uploadVerification = (
            revision,
            body,
            cookie = applicantCookie,
          ) =>
            call(applicantPath + "/document/" + revision, {
              method: "PUT",
              cookie,
              type: "image/png",
              body,
            });
          assert.equal(
            (
              await uploadVerification(
                draft.revision,
                Buffer.from("invalid image"),
              )
            ).status,
            415,
          );
          assert.equal(
            (
              await uploadVerification(
                draft.revision,
                Buffer.from("invalid image"),
                otherCustomer.cookie,
              )
            ).status,
            409,
          );
          const uploadResponse = await uploadVerification(
            draft.revision,
            image,
          );
          assert.equal(uploadResponse.status, 200);
          const withDocument = await uploadResponse.json();
          assert.equal(withDocument.has_document, true);
          assert.equal(withDocument.verification_image, undefined);
          const submittedResponse = await submit(withDocument.revision);
          assert.equal(submittedResponse.status, 200);
          const submitted = await submittedResponse.json();
          assert.equal((await submit(withDocument.revision)).status, 409);

          const docPath = staffPath + "/" + draft.id + "/document";
          const choice = (status, revision, fields, cookie = admin) =>
            call(staffPath + "/" + draft.id + "/decision", {
              method: "POST",
              cookie,
              body: { status, revision, ...fields },
            });
          assert.equal(
            (await call(docPath, { cookie: otherCustomer.cookie })).status,
            403,
          );
          assert.equal(
            (await call("/media/" + draft.id + "/main")).status,
            404,
          );
          const document = await call(docPath, { cookie: admin });
          assert.equal(document.status, 200);
          assert.equal(
            document.headers.get("cache-control"),
            "private, no-store",
          );
          const originalImage = Buffer.from(await document.arrayBuffer());
          const meta = await sharp(originalImage).metadata();
          assert.equal(meta.format, "webp");
          assert.equal(
            (
              await call(staffPath, { cookie: admin }).then((r) => r.json())
            ).find(({ id }) => id === draft.id).status,
            "submitted",
          );
          assert.equal(
            await call(applicantPath, { cookie: otherCustomer.cookie }).then(
              (r) => r.json(),
            ),
            null,
          );
          const requested = await choice(
            "changes_requested",
            submitted.revision,
            { reason: "Correct your shop name" },
          );
          assert.equal(requested.status, 200);
          assert.equal((await call(docPath, { cookie: admin })).status, 404);
          const changes = await requested.json();
          assert.equal(changes.has_document, true);
          assert.equal(changes.reason, "Correct your shop name");
          const corrected = await save({
            ...fields,
            shop_name: "Corrected Fixture Shop",
            revision: changes.revision,
          });
          assert.equal(corrected.status, 200);
          const correctedDraft = await corrected.json();
          assert.equal(correctedDraft.has_document, true);
          const replacement = await sharp({
            create: { width: 7, height: 5, channels: 3, background: "blue" },
          })
            .png()
            .toBuffer();
          assert.equal(
            (await uploadVerification(changes.revision, replacement)).status,
            409,
          );
          const replaced = await uploadVerification(
            correctedDraft.revision,
            replacement,
          );
          assert.equal(replaced.status, 200);
          const replacedDraft = await replaced.json();
          assert.equal(replacedDraft.has_document, true);
          assert.notEqual(replacedDraft.revision, correctedDraft.revision);
          assert.equal((await call(docPath, { cookie: admin })).status, 404);
          assert.equal((await submit(correctedDraft.revision)).status, 409);
          const resubmitted = await submit(replacedDraft.revision);
          assert.equal(resubmitted.status, 200);
          const current = (await resubmitted.json()).revision;
          const reviewReplacement = await call(docPath, { cookie: admin });
          assert.equal(reviewReplacement.status, 200);
          const replacementImage = Buffer.from(
            await reviewReplacement.arrayBuffer(),
          );
          assert.notDeepEqual(replacementImage, originalImage);
          const replacementMeta = await sharp(replacementImage).metadata();
          assert.deepEqual(
            [
              replacementMeta.format,
              replacementMeta.width,
              replacementMeta.height,
            ],
            ["webp", 7, 5],
          );
          assert.deepEqual(
            (
              await pool.query(
                "select verification_image from shopsure.retailer_applications where id=$1",
                [draft.id],
              )
            ).rows,
            [{ verification_image: replacementImage }],
          );
          assert.equal((await choice("approved", current)).status, 400);
          const unknownCentre = await choice("approved", current, {
            pickup_site_id: randomUUID(),
          });
          assert.equal(unknownCentre.status, 409);
          assert.equal(
            (await unknownCentre.json()).code,
            "pickup_site_unavailable",
          );
          const approval = { pickup_site_id: pickup.id };
          const verdicts = await Promise.all([
            choice("approved", current, approval),
            choice("approved", current, approval, superadmin),
          ]);
          assert.deepEqual(
            verdicts.map(({ status }) => status).sort(),
            [200, 409],
          );
          const approved = await verdicts
            .find(({ status }) => status === 200)
            .json();
          assert.equal(approved.has_document, false);
          assert.deepEqual(
            (
              await pool.query(
                "select user_id, verification_image from shopsure.retailer_applications where id=$1",
                [draft.id],
              )
            ).rows,
            [{ user_id: applicant.id, verification_image: null }],
          );
          const { rows: retailer } = await pool.query(
            "select pickup_site_id from shopsure.retailers where id=$1",
            [approved.retailer_id],
          );
          assert.deepEqual(retailer, [approval]);
          assert.deepEqual(
            await call(studioPath, { cookie: applicantCookie }).then((r) =>
              r.json(),
            ),
            { retailer_id: approved.retailer_id },
          );
          assert.equal(
            (await call(studioPath, { cookie: otherCustomer.cookie })).status,
            403,
          );
          assert.deepEqual(
            await call("/api/me", { cookie: applicantCookie }).then((r) =>
              r.json(),
            ),
            { role: "customer", pilot_retailer: true, profile_edit: true },
          );
          assert.equal(
            (await call("/api/cart", { cookie: applicantCookie })).status,
            200,
          );
          assert.equal((await call(docPath, { cookie: admin })).status, 404);
          assert.deepEqual(
            (
              await runtimePool.query(
                "select id from shopsure.retailer_applications",
              )
            ).rows,
            [],
          );
          const recorded = await pool.query(
            "select action from shopsure.audit where subject_id=$1 order by id",
            [draft.id],
          );
          assert.deepEqual(
            recorded.rows.map(({ action }) => action),
            [
              "retailer_document_updated",
              "retailer_application_submitted",
              "retailer_document_viewed",
              "retailer_application_changes_requested",
              "retailer_document_updated",
              "retailer_application_submitted",
              "retailer_document_viewed",
              "retailer_application_approved",
            ],
          );

          await onboardingTest.test(
            "rejection keeps the reason and removes the private document",
            async () => {
              const { cookie, id: userId } = rejectedApplicant;
              const saved = await save(
                { ...fields, shop_name: "Rejected Fixture Shop" },
                cookie,
              );
              assert.equal(saved.status, 200);
              const draft = await saved.json();
              const attached = await uploadVerification(
                draft.revision,
                image,
                cookie,
              );
              assert.equal(attached.status, 200);
              const submitted = await submit(
                (await attached.json()).revision,
                cookie,
              );
              assert.equal(submitted.status, 200);
              const { revision } = await submitted.json();
              const reviewPath = `${staffPath}/${draft.id}`;
              const document = await call(`${reviewPath}/document`, {
                cookie: admin,
              });
              assert.equal(document.status, 200);
              const receivedDocument = Buffer.from(
                await document.arrayBuffer(),
              );
              assert.ok(receivedDocument.length > 0);
              const reject = (reason, cookie = admin) =>
                call(`${reviewPath}/decision`, {
                  method: "POST",
                  cookie,
                  body: { status: "rejected", reason, revision },
                });
              const reason =
                "The submitted shop information could not be verified.";
              assert.equal((await reject(reason, applicantCookie)).status, 403);
              assert.equal((await reject(" ")).status, 400);
              const decision = await reject(reason);
              assert.equal(decision.status, 200);
              const rejected = await decision.json();
              assert.equal(rejected.status, "rejected");
              assert.equal(rejected.reason, reason);
              assert.equal(rejected.has_document, false);
              assert.equal(rejected.retailer_id, null);
              assert.notEqual(rejected.revision, revision);
              assert.equal((await reject(reason)).status, 409);
              assert.equal(
                (await call(`${reviewPath}/document`, { cookie: admin }))
                  .status,
                404,
              );

              const ownRecord = await call(applicantPath, { cookie });
              assert.equal(ownRecord.status, 200);
              assert.deepEqual(await ownRecord.json(), rejected);
              assert.equal(
                (await save({ ...fields, revision: rejected.revision }, cookie))
                  .status,
                409,
              );
              assert.equal((await call(studioPath, { cookie })).status, 403);
              assert.equal((await call("/api/cart", { cookie })).status, 200);
              const { rows } = await pool.query(
                `select a.status, a.reason, a.retailer_id, a.verification_image, m.role
                 from shopsure.retailer_applications a
                 join shopsure.memberships m on m.user_id=a.user_id
                where a.id=$1 and a.user_id=$2`,
                [draft.id, userId],
              );
              assert.deepEqual(rows, [
                {
                  status: "rejected",
                  reason,
                  retailer_id: null,
                  verification_image: null,
                  role: "customer",
                },
              ]);
              const events = await pool.query(
                `select a.action, u.email as actor_email from shopsure.audit a
                 join shopsure_auth."user" u on u.id=a.actor_id
                where a.subject_id=$1 order by a.id`,
                [draft.id],
              );
              assert.deepEqual(events.rows, [
                {
                  action: "retailer_document_updated",
                  actor_email: enrolledCustomers[1].PROVISION_EMAIL,
                },
                {
                  action: "retailer_application_submitted",
                  actor_email: enrolledCustomers[1].PROVISION_EMAIL,
                },
                {
                  action: "retailer_document_viewed",
                  actor_email: accounts.admin.PROVISION_EMAIL,
                },
                {
                  action: "retailer_application_rejected",
                  actor_email: accounts.admin.PROVISION_EMAIL,
                },
              ]);
            },
          );

          await onboardingTest.test(
            "staff can page past 50 retailers with tied review timestamps",
            async (pagination) => {
              const ids = Array.from({ length: 53 }, () => randomUUID());
              pagination.after(async () => {
                await pool.query(
                  "delete from shopsure.retailer_applications where id=any($1::uuid[])",
                  [ids],
                );
                await pool.query(
                  "delete from shopsure.retailers where id=any($1::uuid[])",
                  [ids],
                );
                await pool.query(
                  'delete from shopsure_auth."user" where id=any($1::text[])',
                  [ids],
                );
              });
              await pool.query(
                `insert into shopsure_auth."user" (id, name, email, "emailVerified")
                 select id, 'Queue fixture', id || '@example.test', false from unnest($1::text[]) as id`,
                [ids],
              );
              await pool.query(
                `insert into shopsure.retailers (id, display_name)
                 select id, 'Queue fixture' from unnest($1::uuid[]) as id`,
                [ids],
              );
              await pool.query(
                `insert into shopsure.retailer_applications (id, user_id, shop_name, legal_name, status, retailer_id, revision, updated_at)
                 select id, id::text, 'Queue fixture', 'Queue fixture', 'approved', id, id,
                        case when ordinal <= 31 then '2001-01-01 00:00:00.123456+00'::timestamptz
                             else '2001-01-01 00:00:00.123457+00'::timestamptz end
                   from unnest($1::uuid[]) with ordinality as fixture(id, ordinal)`,
                [ids],
              );
              const expected = (
                await pool.query(
                  `select id from shopsure.retailer_applications where status='approved' order by updated_at,id`,
                )
              ).rows.map(({ id }) => id);
              assert.equal(expected.length, 54);
              assert.equal(expected.at(-1), approved.id);
              const legacyPath = `${staffPath}?status=approved`;
              const pagedPath = `${legacyPath}&paged=1`;
              assert.equal((await call(pagedPath)).status, 401);
              assert.equal(
                (await call(pagedPath, { cookie: applicantCookie })).status,
                403,
              );
              assert.equal(
                (await call(`${pagedPath}&after=invalid`, { cookie: admin }))
                  .status,
                400,
              );
              const legacy = await call(legacyPath, { cookie: admin });
              assert.equal(legacy.status, 200);
              assert.deepEqual(
                (await legacy.json()).map(({ id }) => id),
                expected.slice(0, 50),
              );
              let after;
              for (let offset = 0; offset < expected.length; offset += 10) {
                const path = after
                  ? `${pagedPath}&after=${encodeURIComponent(after)}`
                  : pagedPath;
                const page = await call(path, { cookie: admin });
                assert.equal(page.status, 200);
                const { items, next_cursor } = await page.json();
                assert.deepEqual(
                  items.map(({ id }) => id),
                  expected.slice(offset, offset + 10),
                );
                if (offset + 10 < expected.length) {
                  assert.equal(typeof next_cursor, "string");
                  assert.ok(next_cursor.length > 0);
                  assert.notEqual(next_cursor, after);
                } else {
                  assert.equal(next_cursor, null);
                }
                after = next_cursor;
                if (offset === 0) {
                  const unpagedCursor = await call(
                    `${legacyPath}&after=${encodeURIComponent(after)}`,
                    { cookie: admin },
                  );
                  assert.equal(unpagedCursor.status, 400);
                  const { rowCount } = await pool.query(
                    "update shopsure.retailer_applications set status='draft',retailer_id=null where id=$1",
                    [items.at(-1).id],
                  );
                  assert.equal(rowCount, 1);
                }
              }
            },
          );

          await onboardingTest.test(
            "retailer products stay private until three distinct photos are published",
            async (catalogueTest) => {
              await pool.query(
                await readFile(
                  new URL("../tools/pilot-catalogue.sql", import.meta.url),
                  "utf8",
                ),
              );
              const foreign = otherCustomer.cookie;
              const catalogueApp = createApp({
                config: {
                  ...config,
                  PILOT_RETAILER_ENABLED: "true",
                  PILOT_CATALOGUE_ENABLED: "true",
                  UPLOAD_ROOT: uploadRoot,
                },
                pool: runtimePool,
                log: () => {},
              });
              const catalogueCall = (path, options) =>
                request(path, { targetApp: catalogueApp, ...options });
              const variants = [
                { size: "M", colour: "Ink", stock: 1 },
                { size: "M", colour: "Cloud", stock: 2 },
              ];
              const create = (cookie, options = variants) =>
                catalogueCall("/api/retailer/products", {
                  method: "POST",
                  cookie,
                  body: {
                    name: "Fixture photo product",
                    base_minor: 600,
                    variants: options,
                  },
                });
              assert.equal((await create(otherCustomer.cookie)).status, 403);
              const duplicate = await create(applicantCookie, [
                variants[0],
                { size: "m", colour: "INK", stock: 1 },
              ]);
              assert.equal(duplicate.status, 400);
              await pool.query(
                `insert into shopsure.retailer_applications(id,user_id,shop_name,legal_name,status,retailer_id,revision)
                 values($1,$2,'Second Fixture Shop','Second Fixture Applicant','approved',$3,$4)`,
                [
                  randomUUID(),
                  otherCustomer.id,
                  accounts.retailer.PROVISION_RETAILER_ID,
                  randomUUID(),
                ],
              );
              const created = await create(applicantCookie);
              assert.equal(created.status, 201);
              const product = await created.json();
              const path = "/api/retailer/products/" + product.id;
              const publish = (active, cookie = applicantCookie) =>
                catalogueCall(path + "/publication", {
                  method: "PUT",
                  cookie,
                  body: { active },
                });
              const upload = (body, cookie = applicantCookie) =>
                catalogueCall(path + "/photo", {
                  method: "PUT",
                  cookie,
                  type: "image/png",
                  body,
                });
              assert.equal((await publish(true, foreign)).status, 404);
              assert.equal((await publish(true)).status, 409);
              assert.equal(
                (await upload(Buffer.from("not an image"))).status,
                415,
              );
              const photo = await upload(image);
              assert.equal(photo.status, 201);
              const { photo_keys: firstGallery } = await photo.json();
              assert.equal(firstGallery.length, 1);
              const [first] = firstGallery;
              assert.match(first, /^[a-f0-9-]{36}$/);
              assert.equal((await upload(image)).status, 409);
              assert.equal((await publish(true)).status, 409);
              await assert.rejects(
                runtimePool.query(
                  "update shopsure.products set active=true,image_key=$2 where id=$1",
                  [product.id, first],
                ),
                { code: "23514" },
              );
              const privateImage = "/media/" + first + "/thumb";
              if (rehearseRuntimeRole) {
                const db = await runtimePool.connect();
                const readDraft = () =>
                  db.query(
                    "select thumb from shopsure.pilot_product_photos where key=$1",
                    [first],
                  );
                const setScope = (retailerId) =>
                  db.query(
                    "select set_config('shopsure.studio_retailer_id',$1,true)",
                    [retailerId],
                  );
                try {
                  assert.equal((await readDraft()).rowCount, 0);
                  await db.query("begin");
                  await setScope(approved.retailer_id);
                  assert.equal((await readDraft()).rowCount, 1);
                  await db.query("commit");
                  assert.equal((await readDraft()).rowCount, 0);

                  await db.query("begin");
                  await setScope(accounts.retailer.PROVISION_RETAILER_ID);
                  assert.equal((await readDraft()).rowCount, 0);
                  assert.equal(
                    (
                      await db.query(
                        "update shopsure.pilot_product_photos set position=2 where key=$1",
                        [first],
                      )
                    ).rowCount,
                    0,
                  );
                  await db.query("rollback");
                  assert.equal((await readDraft()).rowCount, 0);
                } finally {
                  db.release(true);
                }
              }
              const draftMedia = await catalogueCall(privateImage);
              assert.equal(draftMedia.status, 404, await draftMedia.text());
              assert.equal(
                (
                  await catalogueCall(path + "/photo/" + first, {
                    cookie: foreign,
                  })
                ).status,
                404,
              );
              assert.equal(
                (
                  await catalogueCall(path + "/photo/" + first, {
                    cookie: applicantCookie,
                  })
                ).status,
                200,
              );
              const different = await sharp({
                create: {
                  width: 4,
                  height: 4,
                  channels: 3,
                  background: "blue",
                },
              })
                .png()
                .toBuffer();
              const secondUpload = await upload(different);
              assert.equal(secondUpload.status, 201);
              const { photo_keys: secondGallery } = await secondUpload.json();
              const [, second] = secondGallery;
              assert.deepEqual(secondGallery, [first, second]);
              assert.match(second, /^[a-f0-9-]{36}$/);
              const reorder = (keys, expected_keys) =>
                catalogueCall(path + "/gallery", {
                  method: "PUT",
                  cookie: applicantCookie,
                  body: { keys, expected_keys },
                });
              assert.equal(
                (await reorder([second, first], [first])).status,
                409,
              );
              assert.equal(
                (await reorder([second, first], [first, second])).status,
                200,
              );
              const twoPhotos = await publish(true);
              assert.equal(twoPhotos.status, 409);
              const thirdImage = await sharp({
                create: {
                  width: 4,
                  height: 4,
                  channels: 3,
                  background: "green",
                },
              })
                .png()
                .toBuffer();
              const thirdUpload = await upload(thirdImage);
              assert.equal(thirdUpload.status, 201);
              const {
                photo_keys: [, , third],
              } = await thirdUpload.json();
              assert.equal((await publish(true)).status, 200);
              const publicDetail = await catalogueCall(
                "/api/catalogue/" + product.id,
              );
              assert.equal(publicDetail.status, 200);
              const published = await publicDetail.json();
              assert.deepEqual(published.photo_keys, [second, first, third]);
              assert.deepEqual(published.variants, [
                {
                  id: product.variants[1].id,
                  size: "M",
                  colour: "Cloud",
                  inStock: true,
                  stock: 2,
                },
                {
                  id: product.variants[0].id,
                  size: "M",
                  colour: "Ink",
                  inStock: true,
                  stock: 1,
                },
              ]);
              const publicPhoto = await catalogueCall(privateImage);
              assert.equal(publicPhoto.status, 200);
              assert.equal(
                publicPhoto.headers.get("cache-control"),
                "private, no-store",
              );
              await catalogueTest.test(
                "an independent buyer collects a newly approved retailer's published product",
                async (buyerTest) => {
                  const buyerAccount = {
                    ...credentials("customer"),
                    PROVISION_EMAIL: `pilot-buyer-${suffix}@example.com`,
                  };
                  run("provision", buyerAccount);
                  const { cookie: buyer } = await signInCustomer(buyerAccount);
                  const variant = published.variants.find(
                    ({ colour }) => colour === "Cloud",
                  );
                  const added = await pilotCall("/api/cart", {
                    method: "PUT",
                    cookie: buyer,
                    body: { variantId: variant.id, quantity: 1 },
                  });
                  assert.equal(added.status, 200);
                  const cart = await pilotCall("/api/cart", { cookie: buyer });
                  assert.equal(cart.status, 200);
                  const items = [
                    {
                      variant_id: variant.id,
                      name: "Fixture photo product",
                      size: "M",
                      colour: "Cloud",
                      quantity: 1,
                      unit_minor: 600,
                    },
                  ];
                  assert.deepEqual(await cart.json(), [
                    { ...items[0], image_key: published.image_key },
                  ]);
                  const confirmed = await post(
                    "confirm",
                    buyer,
                    await quote(buyer, pickupDetails, 0, items),
                  );
                  assert.equal(
                    confirmed.status,
                    201,
                    await confirmed.clone().text(),
                  );
                  const order = await confirmed.json();
                  assert.equal(order.mode, "no_money_pilot");
                  assert.deepEqual(order.pickup_site, pickup);
                  assert.deepEqual(order.items, items);
                  assert.equal(order.total_minor, 600);

                  const { advance, listedOrder, pickupCode } = pilotHandoffs(
                    order.id,
                  );
                  const expected = (status, courierId) =>
                    pickupProjection(order, status, courierId);
                  assert.deepEqual(
                    await listedOrder(admin),
                    expected("confirmed"),
                  );
                  await assertAdvance(
                    await advance(admin, "pack"),
                    expected("packed"),
                  );
                  await assertAdvance(
                    await advance(superadmin, "assign", {
                      courier_id: courier.id,
                    }),
                    expected("assigned", courier.id),
                  );
                  assert.deepEqual(
                    await listedOrder(courier.cookie),
                    expected("assigned", courier.id),
                  );
                  await assertAdvance(
                    await advance(courier.cookie, "dispatch"),
                    expected("in_transit", courier.id),
                  );
                  assert.deepEqual(
                    await listedOrder(centre.cookie),
                    expected("in_transit", courier.id),
                  );
                  assert.equal(
                    (await advance(wrongCentre.cookie, "receive")).status,
                    404,
                  );
                  await assertAdvance(
                    await advance(centre.cookie, "receive"),
                    expected("ready_for_pickup", courier.id),
                  );
                  const codeResponse = await pickupCode(buyer);
                  assert.equal(codeResponse.status, 200);
                  const { code } = await codeResponse.json();
                  await assertAdvance(
                    await advance(centre.cookie, "release", { code }),
                    expected("released", courier.id),
                  );
                  const detail = await pilotCall(`/api/orders/${order.id}`, {
                    cookie: buyer,
                  });
                  assert.equal(detail.status, 200);
                  const delivered = await detail.json();
                  assert.equal(delivered.status, "pilot_released");
                  assert.deepEqual(delivered.items, order.items);
                  assert.equal(delivered.recipient, undefined);
                  const { rows: stock } = await pool.query(
                    "select stock from shopsure.variants where id=$1",
                    [variant.id],
                  );
                  assert.deepEqual(stock, [{ stock: 1 }]);

                  await buyerTest.test(
                    "staff withdraws one listing and restores it as a draft",
                    async () => {
                      const endpoint =
                        "/api/admin/pilot-products/" +
                        product.id +
                        "/moderation";
                      const moderate = (
                        blocked,
                        expected_active,
                        cookie = admin,
                      ) =>
                        catalogueCall(endpoint, {
                          method: "POST",
                          cookie,
                          body: { blocked, expected_active },
                        });
                      const bag = () =>
                        pilotCall("/api/cart", {
                          cookie: buyer,
                          method: "PUT",
                          body: { variantId: variant.id, quantity: 1 },
                        });
                      const directory = await catalogueCall(
                        "/api/admin/pilot-products",
                        { cookie: admin },
                      );
                      assert.ok(
                        (await directory.json()).some(
                          ({ id, active }) => id === product.id && active,
                        ),
                      );
                      const cataloguePath = "/api/catalogue";
                      const other = (
                        await (await catalogueCall(cataloguePath)).json()
                      ).find(({ id }) => id !== product.id);
                      assert.ok(other);
                      assert.equal((await bag()).status, 200);
                      assert.equal(
                        (await moderate(true, true, foreign)).status,
                        403,
                      );
                      assert.equal((await moderate(true, false)).status, 409);
                      for (let attempt = 0; attempt < 2; attempt++) {
                        assert.equal((await moderate(true, true)).status, 200);
                      }
                      const listings = await (
                        await catalogueCall(cataloguePath)
                      ).json();
                      assert.ok(listings.some(({ id }) => id === other.id));
                      assert.ok(!listings.some(({ id }) => id === product.id));
                      assert.equal(
                        (await catalogueCall(privateImage)).status,
                        404,
                      );
                      assert.equal((await publish(true, foreign)).status, 404);
                      assert.equal((await publish(true)).status, 409);
                      assert.equal((await bag()).status, 409);
                      const staleBag = await pilotCall("/api/cart", {
                        cookie: buyer,
                      });
                      assert.equal(staleBag.status, 200);
                      assert.equal(
                        (await staleBag.json()).find(
                          ({ variant_id }) => variant_id === variant.id,
                        )?.withdrawn,
                        true,
                      );
                      assert.equal(
                        (await post("quote", buyer, pickupDetails)).status,
                        409,
                      );
                      assert.equal(
                        (await moderate(false, false, superadmin)).status,
                        200,
                      );
                      assert.equal(
                        (await catalogueCall(cataloguePath + "/" + product.id))
                          .status,
                        404,
                      );
                      assert.equal((await publish(true)).status, 200);
                      const prior = await pilotCall("/api/orders/" + order.id, {
                        cookie: buyer,
                      });
                      assert.deepEqual(await prior.json(), delivered);
                      const { rows: events } = await pool.query(
                        "select action from shopsure.audit where subject_id=$1 and action in ('pilot_product_blocked','pilot_product_unblocked') order by id",
                        [product.id],
                      );
                      assert.deepEqual(
                        events.map(({ action }) => action),
                        ["pilot_product_blocked", "pilot_product_unblocked"],
                      );
                    },
                  );

                  await buyerTest.test(
                    "retailer suspension withdraws listings and preserves past orders",
                    async () => {
                      const changeAccess = (body, cookie = admin) =>
                        catalogueCall(`${staffPath}/${approved.id}/access`, {
                          method: "POST",
                          cookie,
                          body,
                        });
                      const reason = "Fixture policy review";
                      const suspend = {
                        action: "suspend",
                        revision: approved.revision,
                        reason,
                      };
                      assert.equal(
                        (await changeAccess(suspend, null)).status,
                        401,
                      );
                      for (const cookie of [
                        buyer,
                        applicantCookie,
                        centre.cookie,
                      ]) {
                        assert.equal(
                          (await changeAccess(suspend, cookie)).status,
                          403,
                        );
                      }
                      assert.equal(
                        (
                          await changeAccess({
                            action: "suspend",
                            revision: approved.revision,
                          })
                        ).status,
                        400,
                      );
                      const result = await changeAccess(suspend);
                      assert.equal(
                        result.status,
                        200,
                        await result.clone().text(),
                      );
                      const suspended = await result.json();
                      assert.deepEqual(suspended, {
                        ...approved,
                        status: "suspended",
                        reason,
                        revision: suspended.revision,
                        updated_at: suspended.updated_at,
                      });
                      assert.notEqual(suspended.revision, approved.revision);
                      assert.equal((await changeAccess(suspend)).status, 409);
                      const suspendedQueue = await catalogueCall(
                        `${staffPath}?status=suspended`,
                        {
                          cookie: superadmin,
                        },
                      );
                      assert.equal(suspendedQueue.status, 200);
                      assert.deepEqual(await suspendedQueue.json(), [
                        suspended,
                      ]);
                      assert.equal(
                        (await call(studioPath, { cookie: applicantCookie }))
                          .status,
                        403,
                      );
                      assert.equal((await publish(true)).status, 403);
                      assert.equal(
                        (
                          await catalogueCall(path + "/photo/" + first, {
                            cookie: applicantCookie,
                          })
                        ).status,
                        403,
                      );
                      const assertWithdrawn = async () => {
                        assert.equal(
                          (await catalogueCall(`/api/catalogue/${product.id}`))
                            .status,
                          404,
                        );
                        assert.equal(
                          (await catalogueCall(privateImage)).status,
                          404,
                        );
                        const priorOrder = await pilotCall(
                          `/api/orders/${order.id}`,
                          { cookie: buyer },
                        );
                        assert.equal(priorOrder.status, 200);
                        assert.deepEqual(await priorOrder.json(), delivered);
                      };
                      await assertWithdrawn();

                      const reinstate = {
                        action: "reinstate",
                        revision: suspended.revision,
                      };
                      assert.equal(
                        (
                          await changeAccess(
                            { ...reinstate, revision: approved.revision },
                            superadmin,
                          )
                        ).status,
                        409,
                      );
                      const restored = await changeAccess(
                        reinstate,
                        superadmin,
                      );
                      assert.equal(
                        restored.status,
                        200,
                        await restored.clone().text(),
                      );
                      const reinstated = await restored.json();
                      assert.deepEqual(reinstated, {
                        ...approved,
                        revision: reinstated.revision,
                        updated_at: reinstated.updated_at,
                      });
                      assert.notEqual(reinstated.revision, suspended.revision);
                      assert.equal(
                        (await changeAccess(reinstate, superadmin)).status,
                        409,
                      );
                      assert.equal(
                        (await call(studioPath, { cookie: applicantCookie }))
                          .status,
                        200,
                      );
                      await assertWithdrawn();
                      const studio = await catalogueCall(
                        "/api/retailer/products",
                        { cookie: applicantCookie },
                      );
                      assert.equal(studio.status, 200);
                      const draftProduct = (await studio.json()).find(
                        ({ id }) => id === product.id,
                      );
                      assert.equal(draftProduct.active, false);
                      assert.deepEqual(draftProduct.photo_keys, [
                        second,
                        first,
                        third,
                      ]);
                      const lifecycle = await pool.query(
                        `select action, actor_id is not null as recorded_actor
                         from shopsure.audit where subject_id=$1 and action in
                         ('retailer_application_suspended','retailer_application_reinstated') order by id`,
                        [approved.id],
                      );
                      assert.deepEqual(lifecycle.rows, [
                        {
                          action: "retailer_application_suspended",
                          recorded_actor: true,
                        },
                        {
                          action: "retailer_application_reinstated",
                          recorded_actor: true,
                        },
                      ]);
                      assert.equal((await publish(true)).status, 200);
                    },
                  );
                },
              );
              assert.equal(
                (await reorder([first], [second, first, third])).status,
                409,
              );
              const adjustStock = (
                stock,
                expected_stock,
                cookie = applicantCookie,
              ) =>
                catalogueCall(path + "/variants/" + product.variants[0].id, {
                  method: "PUT",
                  cookie,
                  body: { stock, expected_stock },
                });
              assert.equal((await adjustStock(4, 1, foreign)).status, 409);
              const competingStock = await Promise.all([
                adjustStock(4, 1),
                adjustStock(5, 1),
              ]);
              assert.deepEqual(
                competingStock.map(({ status }) => status).sort(),
                [200, 409],
              );
              const winningStock =
                4 + competingStock.findIndex(({ status }) => status === 200);
              const storedStock = await pool.query(
                "select stock from shopsure.variants where id=$1",
                [product.variants[0].id],
              );
              assert.deepEqual(storedStock.rows, [{ stock: winningStock }]);
              const stockEvents = await pool.query(
                "select actor_id from shopsure.audit where action='pilot_product_stock_changed' and subject_id=$1",
                [product.id],
              );
              assert.deepEqual(stockEvents.rows, [{ actor_id: applicant.id }]);
              assert.equal((await publish(false)).status, 200);
              assert.equal(
                (await reorder([first], [second, first, third])).status,
                200,
              );
              assert.equal((await publish(true)).status, 409);
              assert.equal((await catalogueCall(privateImage)).status, 404);

              await catalogueTest.test(
                "Studio manages product details and atomically replaces a private photo",
                async () => {
                  await pool.query(
                    await readFile(
                      new URL(
                        "../tools/pilot-product-details.sql",
                        import.meta.url,
                      ),
                      "utf8",
                    ),
                  );
                  const detailsApp = createApp({
                    config: readConfig({
                      ...config,
                      ...pilotSettings,
                      RBZ_PUBLIC_HOLIDAYS: "",
                      PILOT_RETAILER_ENABLED: "true",
                      PILOT_CATALOGUE_ENABLED: "true",
                      PILOT_CATALOGUE_DETAILS_ENABLED: "true",
                      UPLOAD_ROOT: uploadRoot,
                    }),
                    pool: runtimePool,
                    log: () => {},
                  });
                  const call = (path, options) =>
                    request(path, { targetApp: detailsApp, ...options });
                  const productsPath = "/api/retailer/products";
                  const createDraft = (fields) =>
                    call(productsPath, {
                      method: "POST",
                      cookie: applicantCookie,
                      body: {
                        name: "Fixture market bag",
                        base_minor: 630,
                        variants,
                        ...fields,
                      },
                    });
                  const readProducts = async (cookie = applicantCookie) => {
                    const response = await call(productsPath, { cookie });
                    assert.equal(response.status, 200);
                    return response.json();
                  };
                  const checkConflict = async (response, code) => {
                    assert.equal(response.status, 409);
                    assert.equal((await response.json()).code, code);
                  };
                  assert.equal(
                    (await createDraft({ category: "Unlisted" })).status,
                    400,
                  );
                  const bornComplete = await createDraft({
                    category: "Bags",
                    description: "A synthetic shopping bag.",
                  });
                  assert.equal(bornComplete.status, 201);
                  const { id: completeId } = await bornComplete.json();
                  const complete = (await readProducts()).find(
                    ({ id }) => id === completeId,
                  );
                  assert.equal(complete.category, "Bags");
                  assert.equal(
                    complete.description,
                    "A synthetic shopping bag.",
                  );
                  assert.equal(complete.active, false);

                  const created = await createDraft({});
                  assert.equal(created.status, 201);
                  const { id } = await created.json();
                  const path = `${productsPath}/${id}`;
                  const publicPath = `/api/catalogue/${id}`;
                  const readProduct = async () => {
                    const current = (await readProducts()).find(
                      (product) => product.id === id,
                    );
                    assert.ok(current);
                    return current;
                  };
                  const upload = (body, key, cookie = applicantCookie) =>
                    call(`${path}/photo${key ? `/${key}` : ""}`, {
                      method: "PUT",
                      cookie,
                      type: "image/png",
                      body,
                    });
                  const publish = (active = true) =>
                    call(`${path}/publication`, {
                      method: "PUT",
                      cookie: applicantCookie,
                      body: { active },
                    });
                  const edit = (fields, cookie = applicantCookie) =>
                    call(`${path}/details`, {
                      method: "PUT",
                      cookie,
                      body: fields,
                    });
                  const markup = (cookie) =>
                    call(`/api/admin/products/${id}/markup`, {
                      method: "PUT",
                      cookie,
                      body: { minor: 145 },
                    });
                  assert.equal((await markup(applicantCookie)).status, 403);
                  assert.equal((await markup(admin)).status, 200);
                  const draft = await readProduct();
                  assert.equal(draft.price_minor, 775);
                  assert.equal(draft.base_minor, 630);
                  assert.equal(draft.description, null);
                  assert.equal(draft.category, null);
                  assert.equal(
                    (await readProducts(foreign)).some(
                      (product) => product.id === id,
                    ),
                    false,
                  );
                  assert.equal((await call(publicPath)).status, 404);

                  assert.equal((await upload(image)).status, 201);
                  const added = await upload(different);
                  assert.equal(added.status, 201);
                  const {
                    photo_keys: [first, second],
                  } = await added.json();
                  assert.notEqual(first, second);
                  await checkConflict(
                    await publish(),
                    "product_needs_three_photos",
                  );
                  const thirdImage = await sharp({
                    create: {
                      width: 5,
                      height: 5,
                      channels: 3,
                      background: "teal",
                    },
                  })
                    .png()
                    .toBuffer();
                  const thirdUpload = await upload(thirdImage);
                  assert.equal(thirdUpload.status, 201);
                  const {
                    photo_keys: [, , third],
                  } = await thirdUpload.json();
                  await checkConflict(await publish(), "product_needs_details");
                  const productDetails = {
                    name: "Fixture market bag edited",
                    description: "A synthetic bag with two handles.",
                    category: "Bags",
                    base_minor: 655,
                    expected_revision: draft.details_revision,
                  };
                  const alternate = {
                    ...productDetails,
                    description: "Two synthetic straps.",
                    base_minor: 665,
                  };
                  assert.equal(
                    (await edit(productDetails, foreign)).status,
                    404,
                  );
                  assert.equal(
                    (await edit({ ...productDetails, markup_minor: 0 })).status,
                    400,
                  );
                  assert.equal(
                    (await edit({ ...productDetails, description: " " }))
                      .status,
                    400,
                  );
                  const changes = await Promise.all([
                    edit(productDetails),
                    edit(alternate),
                  ]);
                  assert.deepEqual(
                    changes.map(({ status }) => status).sort(),
                    [200, 409],
                  );
                  const winner =
                    changes[0].status === 200 ? productDetails : alternate;
                  await checkConflict(
                    changes.find(({ status }) => status === 409),
                    "product_details_changed",
                  );
                  const edited = await readProduct();
                  assert.equal(edited.description, winner.description);
                  assert.equal(edited.category, winner.category);
                  assert.equal(edited.name, winner.name);
                  assert.equal(edited.base_minor, winner.base_minor);
                  assert.equal(edited.price_minor, winner.base_minor + 145);
                  assert.notEqual(
                    edited.details_revision,
                    draft.details_revision,
                  );
                  assert.deepEqual(edited.variants, draft.variants);
                  const detailsEvents = await pool.query(
                    "select actor_id from shopsure.audit where action='pilot_product_details_updated' and subject_id=$1",
                    [id],
                  );
                  assert.deepEqual(detailsEvents.rows, [
                    { actor_id: applicant.id },
                  ]);

                  const imageRows = async () =>
                    (
                      await pool.query(
                        "select key, position, main from shopsure.pilot_product_photos where product_id=$1 order by position",
                        [id],
                      )
                    ).rows;
                  const before = await imageRows();
                  assert.deepEqual(
                    before.map(({ key, position }) => ({ key, position })),
                    [
                      { key: first, position: 1 },
                      { key: second, position: 2 },
                      { key: third, position: 3 },
                    ],
                  );
                  const replacement = await sharp({
                    create: {
                      width: 6,
                      height: 5,
                      channels: 3,
                      background: "red",
                    },
                  })
                    .png()
                    .toBuffer();
                  assert.equal(
                    (await upload(replacement, first, foreign)).status,
                    404,
                  );
                  assert.equal(
                    (await upload(Buffer.from("invalid"), first)).status,
                    415,
                  );
                  await checkConflict(
                    await upload(different, first),
                    "duplicate_photo",
                  );
                  assert.deepEqual(await imageRows(), before);
                  const replaced = await upload(replacement, first);
                  assert.equal(replaced.status, 200);
                  const {
                    photo_keys: [newCover, unchangedPhoto],
                  } = await replaced.json();
                  assert.notEqual(newCover, first);
                  assert.equal(unchangedPhoto, second);
                  const after = await imageRows();
                  assert.deepEqual(
                    after.map(({ key, position }) => ({ key, position })),
                    [
                      { key: newCover, position: 1 },
                      { key: second, position: 2 },
                      { key: third, position: 3 },
                    ],
                  );
                  assert.deepEqual(after[1], before[1]);
                  const replacedImage = await sharp(after[0].main).metadata();
                  assert.deepEqual(
                    [
                      replacedImage.format,
                      replacedImage.width,
                      replacedImage.height,
                    ],
                    ["webp", 6, 5],
                  );
                  await checkConflict(
                    await upload(replacement, first),
                    "gallery_changed",
                  );
                  assert.deepEqual(await imageRows(), after);
                  assert.equal(
                    (await call(`/media/${newCover}/thumb`)).status,
                    404,
                  );
                  assert.equal(
                    (
                      await call(`${path}/photo/${newCover}`, {
                        cookie: applicantCookie,
                      })
                    ).status,
                    200,
                  );

                  assert.equal((await publish()).status, 200);
                  const detail = await call(publicPath);
                  assert.equal(detail.status, 200);
                  const listed = await detail.json();
                  assert.equal(listed.description, winner.description);
                  assert.equal(listed.category, winner.category);
                  assert.equal(listed.price_minor, edited.price_minor);
                  assert.equal(listed.base_minor, undefined);
                  assert.equal(listed.markup_minor, undefined);
                  assert.equal(listed.details_revision, undefined);
                  assert.equal(listed.image_key, newCover);
                  assert.deepEqual(listed.photo_keys, [
                    newCover,
                    second,
                    third,
                  ]);
                  assert.equal(
                    (await call(`/media/${first}/thumb`)).status,
                    404,
                  );
                  await checkConflict(
                    await edit({
                      ...winner,
                      expected_revision: edited.details_revision,
                    }),
                    "product_is_published",
                  );
                  await checkConflict(
                    await upload(image, newCover),
                    "product_is_published",
                  );
                  const photoEvents = await pool.query(
                    "select actor_id from shopsure.audit where action='pilot_product_photo_replaced' and subject_id=$1",
                    [id],
                  );
                  assert.deepEqual(photoEvents.rows, [
                    { actor_id: applicant.id },
                  ]);

                  const buyer = rejectedApplicant.cookie;
                  const option = listed.variants.find(
                    ({ colour }) => colour === "Cloud",
                  );
                  const addToBag = () =>
                    call("/api/cart", {
                      method: "PUT",
                      cookie: buyer,
                      body: { variantId: option.id, quantity: 1 },
                      expectedCartQuantity: "0",
                    });
                  assert.equal((await addToBag()).status, 200);
                  const chosen = {
                    variant_id: option.id,
                    name: edited.name,
                    quantity: 1,
                    size: option.size,
                    colour: option.colour,
                    unit_minor: edited.price_minor,
                  };
                  const confirmation = await post(
                    "confirm",
                    buyer,
                    await quote(buyer, pickupDetails, 0, [chosen], detailsApp),
                    detailsApp,
                  );
                  assert.equal(confirmation.status, 201);
                  const oldOrder = await confirmation.json();
                  assert.equal(oldOrder.mode, "no_money_pilot");
                  assert.equal(oldOrder.total_minor, edited.price_minor);
                  assert.deepEqual(oldOrder.items, [chosen]);
                  assert.equal((await addToBag()).status, 200);
                  assert.equal((await publish(false)).status, 200);
                  assert.equal((await call(publicPath)).status, 404);
                  assert.equal(
                    (await post("quote", buyer, pickupDetails, detailsApp))
                      .status,
                    409,
                  );
                  const repriced = await edit({
                    ...winner,
                    name: "Fixture market bag repriced",
                    base_minor: winner.base_minor + 100,
                    expected_revision: edited.details_revision,
                  });
                  assert.equal(repriced.status, 200);
                  assert.equal((await publish()).status, 200);
                  const latestQuote = await post(
                    "quote",
                    buyer,
                    pickupDetails,
                    detailsApp,
                  );
                  assert.equal(latestQuote.status, 200);
                  assert.equal(
                    (await latestQuote.json()).total_minor,
                    oldOrder.total_minor + 100,
                  );
                  const historical = await call(`/api/orders/${oldOrder.id}`, {
                    cookie: buyer,
                  });
                  assert.equal(historical.status, 200);
                  const historicalOrder = await historical.json();
                  assert.deepEqual(historicalOrder.items, oldOrder.items);
                  assert.equal(
                    historicalOrder.total_minor,
                    oldOrder.total_minor,
                  );
                  const snapshot = await pool.query(
                    `select snapshot->'items' as items, snapshot->'total_minor' as total_minor
                     from shopsure.pilot_orders where id=$1 and customer_id=$2`,
                    [oldOrder.id, rejectedApplicant.id],
                  );
                  assert.deepEqual(snapshot.rows, [
                    { items: [chosen], total_minor: edited.price_minor },
                  ]);

                  const { rows: fixtureProducts } = await pool.query(
                    `insert into shopsure.products (id,retailer_id,name,requires_size,base_minor,markup_minor,pilot_catalogue)
                     select gen_random_uuid(),$1,'Storage limit fixture',false,100,0,true
                     from generate_series(1,49-(select count(*)::int from shopsure.products where retailer_id=$1 and pilot_catalogue))
                     returning id`,
                    [approved.retailer_id],
                  );
                  const fixtureIds = fixtureProducts.map(({ id }) => id);
                  try {
                    const creates = await Promise.all([
                      createDraft({}),
                      createDraft({}),
                    ]);
                    assert.deepEqual(
                      creates.map(({ status }) => status).sort(),
                      [201, 409],
                    );
                    await checkConflict(
                      creates.find(({ status }) => status === 409),
                      "studio_product_limit",
                    );
                    assert.equal((await readProducts()).length, 50);
                    const {
                      rows: [{ count }],
                    } = await pool.query(
                      "select count(*)::int as count from shopsure.products where retailer_id=$1 and pilot_catalogue",
                      [approved.retailer_id],
                    );
                    assert.equal(count, 50);

                    assert.ok(fixtureIds.length >= 5);
                    await pool.query(
                      `insert into shopsure.pilot_product_photos (key,product_id,digest,position,main,thumb)
                       select gen_random_uuid(),($1::uuid[])[(n-1)/6+1],n::text,(n-1)%6+1,
                         convert_to(repeat('x',5*1024*1024),'UTF8'),decode('01','hex')
                       from generate_series(1,26) n`,
                      [fixtureIds.slice(0, 5)],
                    );
                    assert.equal((await publish(false)).status, 200);
                    const beforeLimitedReplacement = await imageRows();
                    await checkConflict(
                      await upload(image, newCover),
                      "studio_photo_storage_limit",
                    );
                    assert.deepEqual(
                      await imageRows(),
                      beforeLimitedReplacement,
                    );
                    await checkConflict(
                      await upload(image),
                      "studio_photo_storage_limit",
                    );
                  } finally {
                    await pool.query(
                      "delete from shopsure.pilot_product_photos where product_id=any($1::uuid[])",
                      [fixtureIds],
                    );
                    await pool.query(
                      "delete from shopsure.products where id=any($1::uuid[])",
                      [fixtureIds],
                    );
                  }
                },
              );
            },
          );
        },
      );
      await t.test(
        "central rates and immutable ZiG pilot quotes on the restricted runtime",
        async () => {
          const fxCustomer = {
            ...credentials("customer"),
            PROVISION_EMAIL: `fx-${suffix}@example.com`,
          };
          run("provision", fxCustomer);
          const { cookie } = await signInCustomer(fxCustomer);
          await exerciseExchangeRates({
            request,
            config: { ...config, ...pilotSettings, UPLOAD_ROOT: uploadRoot },
            pool,
            runtimePool,
            superadmin,
            admin,
            cookie,
            pickupDetails,
            variantId,
          });
        },
      );
      await t.test(
        "staff invitation rotates and grants scoped access exactly once",
        async (invitationTest) => {
          const startCandidate = () =>
            createApp({
              config: readConfig({
                ...config,
                ...pilotSettings,
                RBZ_PUBLIC_HOLIDAYS: "",
                PILOT_STAFF_INVITATIONS_ENABLED: "true",
                UPLOAD_ROOT: uploadRoot,
              }),
              pool: runtimePool,
              log: () => {},
              peerIp: () => `10.${subnet[0]}.${subnet[1]}.${peer}`,
            });
          const invitations = startCandidate();
          const issuePath = "/api/admin/staff-invitations";
          const redeemPath = "/api/staff/invitations/redeem";
          const email = `invited-courier-${suffix}@example.invalid`;
          const password = randomBytes(24).toString("hex");
          const role = "deliverer";
          const issue = (body, options) =>
            request(issuePath, {
              method: "POST",
              cookie: superadmin,
              origin: controlOrigin,
              body,
              targetApp: invitations,
              ...options,
            });
          const redeem = (code, fields, options) =>
            request(redeemPath, {
              method: "POST",
              origin: operatorWorkspace,
              body: {
                email,
                code,
                name: "Invited fixture courier",
                password,
                ...fields,
              },
              targetApp: invitations,
              ...options,
            });
          const assertUnavailable = async (response) => {
            assert.equal(response.status, 409);
            assert.equal(
              (await response.json()).code,
              "invitation_unavailable",
            );
            assert.equal(response.headers.get("set-cookie"), null);
          };
          const invite = async (body, options) => {
            const response = await issue(body, options);
            assert.equal(response.status, 201);
            assert.equal(
              response.headers.get("cache-control"),
              "private, no-store",
            );
            const result = await response.json();
            assert.deepEqual(Object.keys(result).sort(), [
              "code",
              "expires_at",
              "id",
            ]);
            assert.match(result.id, /^[0-9a-f-]{36}$/);
            assert.ok(Date.parse(result.expires_at) > Date.now());
            assert.match(result.code, /^[A-Za-z0-9_-]{43}$/);
            return result;
          };
          const codeForTesting = randomBytes(32).toString("base64url");
          const native = { origin: undefined, expoOrigin: "shopsure://" };
          const seedInput = { email, role };
          for (const [cookie, enabled] of [
            [superadmin, true],
            [admin, undefined],
          ]) {
            const response = await request("/api/me", {
              cookie,
              origin: controlOrigin,
              targetApp: invitations,
            });
            assert.equal(response.status, 200);
            assert.equal((await response.json()).staff_invitations, enabled);
          }
          assert.equal(
            (await issue(seedInput, { targetApp: pilotApp })).status,
            404,
          );
          assert.equal(
            (await redeem(codeForTesting, {}, { targetApp: pilotApp })).status,
            404,
          );
          assert.equal(
            (await issue(seedInput, { cookie: undefined })).status,
            401,
          );
          assert.equal((await issue(seedInput, { cookie: admin })).status, 403);
          assert.equal(
            (await issue(seedInput, { cookie: courier.cookie })).status,
            403,
          );
          assert.equal(
            (await issue(seedInput, { origin: operatorWorkspace })).status,
            403,
          );
          for (const body of [
            { email, role: "customer" },
            { email, role: "superadmin" },
            { email, role: "retailer" },
            { ...seedInput, retailer_id: sampleRetailer },
            { ...seedInput, pickup_site_id: pickup.id },
            { email, role: "pickup_operator" },
          ]) {
            const invalid = await issue(body);
            assert.equal(invalid.status, 400, body.role);
            assert.equal((await invalid.json()).code, "invalid_input");
          }
          const conflict = await issue({
            email: accounts.admin.PROVISION_EMAIL,
            role,
          });
          assert.equal(conflict.status, 409);
          assert.equal(
            (await conflict.json()).code,
            "invitation_account_exists",
          );
          const missingCentre = await issue({
            email,
            role: "pickup_operator",
            pickup_site_id: randomUUID(),
          });
          assert.equal(missingCentre.status, 422);
          assert.equal(
            (await missingCentre.json()).code,
            "staff_scope_not_found",
          );

          const expiredEmail = `expired-invite-${suffix}@example.invalid`;
          const expired = await invite({ email: expiredEmail, role: "admin" });
          const operations = { cookie: admin, origin: operatorWorkspace };
          const opsAccount = await request("/api/me", {
            ...operations,
            targetApp: invitations,
          });
          assert.equal(opsAccount.status, 200);
          assert.equal(
            (await opsAccount.json()).operations_staff_invitations,
            true,
          );
          assert.equal(
            (await issue({ email, role: "admin" }, operations)).status,
            403,
          );
          const reserved = await issue(
            { email: expiredEmail, role },
            operations,
          );
          assert.equal(reserved.status, 409);
          assert.equal(
            (await reserved.json()).code,
            "invitation_control_reserved",
          );
          const aged = await pool.query(
            "update shopsure.staff_invitations set expires_at=statement_timestamp()-interval '1 second' where id=$1",
            [expired.id],
          );
          assert.equal(aged.rowCount, 1);
          await assertUnavailable(
            await redeem(expired.code, { email: expiredEmail }),
          );
          const expiredUser = await pool.query(
            'select id from shopsure_auth."user" where email=$1',
            [expiredEmail],
          );
          assert.equal(expiredUser.rowCount, 0);

          await invitationTest.test(
            "pending invitations can be revoked within scope",
            async () => {
              const revoke = (id, options) =>
                request(`${issuePath}/${id}/revoke`, {
                  method: "POST",
                  cookie: superadmin,
                  origin: controlOrigin,
                  targetApp: invitations,
                  ...options,
                });
              const opsEmail = `revoked-ops-${suffix}@example.invalid`;
              const opsInvite = await invite({
                email: opsEmail,
                role: "admin",
              });
              assert.equal(
                (await revoke(opsInvite.id, operations)).status,
                404,
              );
              assert.equal(
                (await revoke(opsInvite.id, { cookie: undefined })).status,
                401,
              );
              assert.equal(
                (await revoke(opsInvite.id, { cookie: courier.cookie })).status,
                403,
              );
              assert.equal(
                (await revoke(opsInvite.id, { origin: operatorWorkspace }))
                  .status,
                403,
              );
              assert.equal(
                (await revoke(opsInvite.id, { targetApp: pilotApp })).status,
                404,
              );
              assert.equal((await revoke("invalid-id")).status, 400);
              const cancelled = await revoke(opsInvite.id.toUpperCase());
              assert.equal(cancelled.status, 200);
              assert.deepEqual(await cancelled.json(), { ok: true });
              assert.equal((await revoke(opsInvite.id)).status, 404);
              const cancellationAudit = await pool.query(
                "select subject_id from shopsure.audit where subject_id=$1 and action='staff_invitation_revoked'",
                [opsInvite.id],
              );
              assert.deepEqual(cancellationAudit.rows, [
                { subject_id: opsInvite.id },
              ]);
              ++peer;
              await assertUnavailable(
                await redeem(opsInvite.code, { email: opsEmail }),
              );

              const centreEmail = `replaced-centre-${suffix}@example.invalid`;
              const input = {
                email: centreEmail,
                role: "pickup_operator",
                pickup_site_id: wrongCentreId,
              };
              const managedByControl = await invite(input);
              assert.equal(
                (await revoke(managedByControl.id, operations)).status,
                404,
              );
              const latest = await invite(input, operations);
              assert.equal((await revoke(managedByControl.id)).status, 404);
              const [revoked, redeemed] = await Promise.all([
                revoke(latest.id, operations),
                redeem(latest.code, { email: centreEmail }),
              ]);
              const cancellationWon = revoked.status === 200;
              assert.deepEqual(
                [revoked.status, redeemed.status],
                cancellationWon ? [200, 409] : [404, 200],
              );
              const proof = await pool.query(
                `select
                (select count(*)::int from shopsure.staff_invitations where id=$1) as pending,
                (select count(*)::int from shopsure_auth."user" where email=$2) as users,
                (select count(*)::int from shopsure.audit where subject_id=$1::uuid::text
                  and action='staff_invitation_revoked') as revoked,
                (select count(*)::int from shopsure.audit where subject_id=$1::uuid::text
                  and action='staff_invitation_redeemed') as redeemed`,
                [latest.id, centreEmail],
              );
              assert.deepEqual(proof.rows, [
                {
                  pending: 0,
                  users: Number(!cancellationWon),
                  revoked: Number(cancellationWon),
                  redeemed: Number(!cancellationWon),
                },
              ]);
              ++peer;
            },
          );

          const scopedEmail = `invited-collection-${suffix}@example.invalid`;
          const scoped = await invite(
            {
              email: scopedEmail,
              role: "pickup_operator",
              pickup_site_id: wrongCentreId,
            },
            operations,
          );
          await pool.query(
            "update shopsure.pickup_sites set pilot_open=false where id=$1",
            [wrongCentreId],
          );
          try {
            await assertUnavailable(
              await redeem(scoped.code, { email: scopedEmail }),
            );
          } finally {
            await pool.query(
              "update shopsure.pickup_sites set pilot_open=true where id=$1",
              [wrongCentreId],
            );
          }
          // Use an isolated, fixed-name guard that only refuses this pickup scope.
          await pool.query(
            `alter table shopsure.memberships add constraint invitation_fixture_refuse_pickup
             check (role <> 'pickup_operator' or pickup_site_id <> '${wrongCentreId}') not valid`,
          );
          try {
            const interrupted = await redeem(scoped.code, {
              email: scopedEmail,
            });
            assert.equal(interrupted.status, 500);
            assert.equal((await interrupted.json()).code, "internal_error");
            assert.equal(interrupted.headers.get("set-cookie"), null);
            const rollback = await pool.query(
              `select
                (select count(*)::int from shopsure_auth."user" where email=$1) as users,
                (select count(*)::int from shopsure.staff_invitations where id=$2) as invitations,
                (select count(*)::int from shopsure.audit where subject_id=$2::uuid::text
                  and action='staff_invitation_redeemed') as redeemed`,
              [scopedEmail, scoped.id],
            );
            assert.deepEqual(rollback.rows, [
              { users: 0, invitations: 1, redeemed: 0 },
            ]);
          } finally {
            await pool.query(
              "alter table shopsure.memberships drop constraint invitation_fixture_refuse_pickup",
            );
          }
          const scopedRedemption = await redeem(scoped.code, {
            email: scopedEmail,
          });
          assert.equal(scopedRedemption.status, 200);
          assert.equal(scopedRedemption.headers.get("set-cookie"), null);
          const scopedMembership = await pool.query(
            `select m.role,m.pickup_site_id
             from shopsure.memberships m join shopsure_auth."user" u on m.user_id=u.id
             where u.email=$1`,
            [scopedEmail],
          );
          assert.deepEqual(scopedMembership.rows, [
            { role: "pickup_operator", pickup_site_id: wrongCentreId },
          ]);

          const first = await invite(seedInput);
          const latest = await invite({
            ...seedInput,
            email: email.toUpperCase(),
          });
          assert.notEqual(first.id, latest.id);
          assert.notEqual(first.code, latest.code);
          const persisted = await pool.query(
            `select i.id,i.code_digest,i.role,i.pickup_site_id,to_jsonb(i) as stored,
                    u.email as issuer_email
             from shopsure.staff_invitations i join shopsure_auth."user" u on i.issued_by=u.id
             where i.email=$1`,
            [email],
          );
          assert.equal(persisted.rowCount, 1);
          const [{ stored: storedInvitation, ...persistedInvitation }] =
            persisted.rows;
          assert.equal(
            JSON.stringify(storedInvitation).includes(latest.code),
            false,
          );
          assert.deepEqual(persistedInvitation, {
            id: latest.id,
            code_digest: createHash("sha256").update(latest.code).digest(),
            role,
            pickup_site_id: null,
            issuer_email: accounts.superadmin.PROVISION_EMAIL,
          });
          const privileges = await runtimePool.query(
            `select
              has_table_privilege('shopsure.staff_invitations','TRUNCATE') as can_truncate,
              has_table_privilege('shopsure.staff_invitations','TRIGGER') as can_add_triggers,
              has_column_privilege('shopsure.staff_invitations','email','UPDATE') as can_change_email`,
          );
          assert.deepEqual(privileges.rows, [
            {
              can_truncate: false,
              can_add_triggers: false,
              can_change_email: false,
            },
          ]);
          assert.equal(
            (await redeem(latest.code, {}, { origin: controlOrigin })).status,
            403,
          );
          assert.equal(
            (await redeem(latest.code, { role: "superadmin" })).status,
            400,
          );
          await assertUnavailable(await redeem(first.code));
          await assertUnavailable(
            await redeem(latest.code, {
              email: `uninvited-${suffix}@example.invalid`,
            }),
          );

          peer++;
          const limited = await Promise.all(
            Array.from({ length: 11 }, () =>
              redeem(codeForTesting, {}, native),
            ),
          );
          assert.deepEqual(
            limited.map(({ status }) => status).sort((a, b) => a - b),
            [...Array(10).fill(409), 429],
          );
          const blocked = await redeem(
            latest.code,
            {},
            {
              ...native,
              targetApp: startCandidate(),
            },
          );
          assert.equal(blocked.status, 429);
          assert.equal((await blocked.json()).code, "invitation_limited");
          assert.equal(blocked.headers.get("set-cookie"), null);
          const retryAfter = Number(blocked.headers.get("retry-after"));
          assert.ok(retryAfter > 0 && retryAfter <= 60);

          peer++;
          const race = await Promise.all([
            redeem(latest.code, {}, native),
            redeem(latest.code),
          ]);
          assert.deepEqual(race.map(({ status }) => status).sort(), [200, 409]);
          const accepted = race.find(({ status }) => status === 200);
          assert.deepEqual(await accepted.json(), { ok: true });
          assert.equal(accepted.headers.get("set-cookie"), null);
          await assertUnavailable(race.find(({ status }) => status === 409));
          await assertUnavailable(await redeem(latest.code));
          const consumed = await pool.query(
            "select id from shopsure.staff_invitations where email=$1",
            [email],
          );
          assert.equal(consumed.rowCount, 0);
          const proof = await pool.query(
            `select u.id,m.role,m.pickup_site_id,
                    (select count(*)::int from shopsure_auth.account a where a."userId"=u.id
                      and a."providerId"='credential' and a.password<>$2) as credentials,
                    (select count(*)::int from shopsure_auth.session s where s."userId"=u.id) as sessions,
                    (select count(*)::int from shopsure.audit a where a.subject_id=u.id
                      and a.action='account_provisioned_deliverer' and a.actor_id=issuer.id) as created,
                    (select count(*)::int from shopsure.audit a where a.subject_id=$3
                      and a.action='staff_invitation_issued' and a.actor_id=issuer.id) as issued,
                    (select count(*)::int from shopsure.audit a where a.subject_id=$3
                      and a.action='staff_invitation_redeemed' and a.actor_id=u.id) as redeemed
             from shopsure_auth."user" u join shopsure.memberships m on u.id=m.user_id
             cross join shopsure_auth."user" issuer
             where u.email=$1 and issuer.email=$4`,
            [email, password, latest.id, accounts.superadmin.PROVISION_EMAIL],
          );
          assert.equal(proof.rowCount, 1);
          const [{ id, ...stored }] = proof.rows;
          assert.deepEqual(stored, {
            role,
            pickup_site_id: null,
            credentials: 1,
            sessions: 0,
            created: 1,
            issued: 1,
            redeemed: 1,
          });

          const signedIn = await login(
            authPath,
            { PROVISION_EMAIL: email, PROVISION_PASSWORD: password },
            { expoOrigin: "shopsure://", targetApp: invitations },
          );
          assert.equal(signedIn.status, 200);
          const { user } = await signedIn.json();
          assert.equal(user.id, id);
          const cookie = signedIn.headers
            .getSetCookie()
            .map((value) => value.split(";")[0])
            .join("; ");
          assert.match(cookie, /shopsure\.session_token=/);
          const identity = await request("/api/me", {
            cookie,
            targetApp: invitations,
          });
          assert.equal(identity.status, 200);
          assert.deepEqual(await identity.json(), {
            role,
            pilot_fulfilment: true,
          });
          assert.equal(user.email, email);

          peer++;
          const adminEmail = `invited-admin-${suffix}@example.invalid`;
          const adminInvite = await invite({
            email: adminEmail,
            role: "admin",
          });
          const activated = await redeem(adminInvite.code, {
            email: adminEmail,
          });
          assert.equal(activated.status, 200);
          assert.deepEqual(await activated.json(), { ok: true });
          assert.equal(activated.headers.get("set-cookie"), null);
          unusedTokens.add("invitation-admin-login");
          const adminLogin = await login(
            staffPath,
            { PROVISION_EMAIL: adminEmail, PROVISION_PASSWORD: password },
            {
              origin: operatorWorkspace,
              captchaToken: "invitation-admin-login",
              targetApp: invitations,
            },
          );
          assert.equal(adminLogin.status, 200);
          const adminCookie = adminLogin.headers
            .getSetCookie()
            .map((value) => value.split(";")[0])
            .join("; ");
          assert.match(adminCookie, /shopsure\.session_token=/);
          const adminIdentity = await request("/api/me", {
            cookie: adminCookie,
            origin: operatorWorkspace,
            targetApp: invitations,
          });
          assert.equal(adminIdentity.status, 200);
          assert.deepEqual(await adminIdentity.json(), {
            role: "admin",
            pilot_fulfilment: true,
            pilot_fulfilment_search: true,
            operations_staff_invitations: true,
          });

          const { user: invitedAdmin } = await adminLogin.json();
          await invitationTest.test(
            "Control keeps active fulfilment staffed and revokes all sessions safely",
            async () => {
              const access = (path, options) =>
                request(staffAccessPath + path, {
                  cookie: superadmin,
                  origin: controlOrigin,
                  targetApp: invitations,
                  ...options,
                });
              const roster = async () => {
                const response = await access("");
                assert.equal(response.status, 200);
                const { assignments } = await response.json();
                return assignments;
              };
              const change = ({ id, version }, body, options) =>
                access("/" + id, {
                  method: "POST",
                  body: { expectedVersion: version, ...body },
                  ...options,
                });
              const revoke = { role: "revoke" };
              const move = (scopeId) => ({
                role: "pickup_operator",
                scopeId,
              });
              const assertError = async (response, status, code) => {
                assert.equal(response.status, status);
                assert.equal((await response.json()).code, code);
              };
              const loginOperator = () =>
                login(
                  authPath,
                  {
                    PROVISION_EMAIL: scopedEmail,
                    PROVISION_PASSWORD: password,
                  },
                  { expoOrigin: "shopsure://", targetApp: invitations },
                );
              peer++;
              const initialOperator = await loginOperator();
              assert.equal(initialOperator.status, 200);
              const { user: invitedOperator } = await initialOperator.json();
              const rows = await roster();
              const {
                rows: [protectedAdmin],
              } = await pool.query(
                'select id from shopsure_auth."user" where email=$1',
                [accounts.superadmin.PROVISION_EMAIL],
              );
              assert.ok(!rows.some(({ id }) => id === protectedAdmin.id));
              for (const [id, role, scopeId] of [
                [invitedAdmin.id, "admin", null],
                [user.id, "deliverer", null],
                [invitedOperator.id, "pickup_operator", wrongCentreId],
              ]) {
                const match = rows.filter((row) => row.id === id);
                assert.equal(match.length, 1);
                assert.equal(match[0].role, role);
                assert.equal(match[0].scopeId, scopeId);
                assert.ok(match[0].version);
              }
              const invitedCourier = rows.find(({ id }) => id === user.id);
              const staffAdmin = rows.find(({ id }) => id === invitedAdmin.id);
              const initialMain = rows.find(
                ({ id }) => id === invitedOperator.id,
              );
              const initialAlternate = rows.find(
                ({ id }) => id === wrongCentre.id,
              );
              assert.equal(
                (await change({ id: protectedAdmin.id, version: "1" }, revoke))
                  .status,
                404,
              );
              for (const assignment of [invitedCourier, staffAdmin]) {
                assert.equal(
                  (await change(assignment, move(wrongCentreId))).status,
                  403,
                );
              }
              for (const options of [
                { cookie: adminCookie },
                { cookie },
                { origin: operatorWorkspace },
              ]) {
                assert.equal(
                  (await change(initialMain, revoke, options)).status,
                  403,
                );
              }

              const governanceSite = randomUUID();
              assert.equal(
                (
                  await request("/api/pilot/centres", {
                    method: "POST",
                    cookie: adminCookie,
                    targetApp: invitations,
                    body: {
                      key: governanceSite,
                      name: "Governance fixture centre",
                    },
                  })
                ).status,
                201,
              );
              for (const assignment of [initialMain, initialAlternate]) {
                const changed = await change(assignment, move(governanceSite));
                assert.equal(changed.status, 200);
                assert.equal((await changed.json()).scopeId, governanceSite);
              }
              const coverage = (await roster()).filter(
                ({ scopeId }) => scopeId === governanceSite,
              );
              assert.deepEqual(
                coverage.map(({ id }) => id).sort(),
                [invitedOperator.id, wrongCentre.id].sort(),
              );
              const mainOperator = coverage.find(
                ({ id }) => id === invitedOperator.id,
              );
              const alternateOperator = coverage.find(
                ({ id }) => id === wrongCentre.id,
              );

              const newCourierLogin = () =>
                login(
                  authPath,
                  { PROVISION_EMAIL: email, PROVISION_PASSWORD: password },
                  { expoOrigin: "shopsure://", targetApp: invitations },
                );
              const newAdminLogin = (token) => {
                unusedTokens.add(token);
                return login(
                  staffPath,
                  { PROVISION_EMAIL: adminEmail, PROVISION_PASSWORD: password },
                  {
                    origin: operatorWorkspace,
                    captchaToken: token,
                    targetApp: invitations,
                  },
                );
              };
              const sessionCookie = (response) =>
                response.headers
                  .getSetCookie()
                  .map((value) => value.split(";")[0])
                  .join("; ");
              peer++;
              const secondCourier = await newCourierLogin();
              peer++;
              const secondAdmin = await newAdminLogin("second-invited-admin");
              peer++;
              const assignedOperator = await loginOperator();
              peer++;
              const assignedAlternate = await login(
                authPath,
                wrongCentreAccount,
                {
                  expoOrigin: "shopsure://",
                  targetApp: invitations,
                },
              );
              assert.equal(secondCourier.status, 200);
              assert.equal(secondAdmin.status, 200);
              assert.equal(assignedOperator.status, 200);
              assert.equal(assignedAlternate.status, 200);
              const operatorCookie = sessionCookie(assignedOperator);
              const alternateCookie = sessionCookie(assignedAlternate);
              assert.match(operatorCookie, /shopsure\.session_token=/);
              assert.match(alternateCookie, /shopsure\.session_token=/);
              const secondCourierCookie = sessionCookie(secondCourier);
              const secondAdminCookie = sessionCookie(secondAdmin);
              assert.notEqual(secondCourierCookie, cookie);
              assert.notEqual(secondAdminCookie, adminCookie);

              const { cookie: buyer } = await signInCustomer(otherAccount);
              await pool.query(
                "update shopsure.variants set stock=greatest(stock,1) where id=$1",
                [variantId],
              );
              assert.equal(
                (
                  await request("/api/cart", {
                    method: "PUT",
                    cookie: buyer,
                    body: { variantId, quantity: 1 },
                    targetApp: invitations,
                  })
                ).status,
                200,
              );
              // Point the isolated shopping fixture at its own centre for this
              // order, then restore the unrelated catalogue fixture.
              const retailerAt = (site) =>
                pool.query(
                  `update shopsure.retailers r set pickup_site_id=$1
                   from shopsure.products p where p.retailer_id=r.id and p.id=$2`,
                  [site, product.id],
                );
              assert.equal((await retailerAt(governanceSite)).rowCount, 1);
              let order;
              try {
                const confirmation = await post(
                  "confirm",
                  buyer,
                  await quote(buyer, pickupDetails, 0, undefined, invitations),
                  invitations,
                );
                assert.equal(confirmation.status, 201);
                order = await confirmation.json();
                assert.equal(order.pickup_site.id, governanceSite);
              } finally {
                await retailerAt(pickup.id);
              }
              const { advance, pickupCode } = pilotHandoffs(order.id);
              assert.equal((await advance(adminCookie, "pack")).status, 200);
              assert.equal(
                (await advance(adminCookie, "assign", { courier_id: user.id }))
                  .status,
                200,
              );
              await assertError(
                await change(invitedCourier, revoke),
                409,
                "staff_courier_in_use",
              );
              assert.equal((await advance(cookie, "dispatch")).status, 200);
              await assertError(
                await change(invitedCourier, revoke),
                409,
                "staff_courier_in_use",
              );
              const departing = await Promise.all([
                change(mainOperator, move(wrongCentreId)),
                change(alternateOperator, move(wrongCentreId)),
              ]);
              assert.deepEqual(
                departing.map(({ status }) => status).sort(),
                [200, 409],
              );
              await assertError(
                departing.find(({ status }) => status === 409),
                409,
                "staff_centre_in_use",
              );
              const [lastOperator, lastOperatorCookie] =
                departing[0].status === 409
                  ? [mainOperator, operatorCookie]
                  : [alternateOperator, alternateCookie];
              await assertError(
                await change(lastOperator, revoke),
                409,
                "staff_centre_in_use",
              );
              await assertError(
                await change(lastOperator, move(wrongCentreId)),
                409,
                "staff_centre_in_use",
              );
              assert.equal(
                (await advance(lastOperatorCookie, "receive")).status,
                200,
              );
              const codeResponse = await pickupCode(buyer);
              assert.equal(codeResponse.status, 200);
              const { code } = await codeResponse.json();
              assert.equal(
                (await advance(lastOperatorCookie, "release", { code })).status,
                200,
              );

              const competing = await Promise.all([
                change(lastOperator, move(demoSite)),
                change(lastOperator, move(wrongCentreId)),
              ]);
              assert.deepEqual(
                competing.map(({ status }) => status).sort(),
                [200, 409],
              );
              await assertError(
                competing.find(({ status }) => status === 409),
                409,
                "staff_assignment_changed",
              );
              const reassigned = await competing
                .find(({ status }) => status === 200)
                .json();
              assert.equal(reassigned.id, lastOperator.id);
              assert.equal(reassigned.role, "pickup_operator");
              assert.ok([demoSite, wrongCentreId].includes(reassigned.scopeId));
              assert.notEqual(reassigned.version, lastOperator.version);
              assert.deepEqual(
                (await roster()).find(({ id }) => id === lastOperator.id)
                  .scopeId,
                reassigned.scopeId,
              );
              for (const assignment of [staffAdmin, invitedCourier]) {
                const revoked = await change(assignment, revoke);
                assert.equal(revoked.status, 200);
                assert.deepEqual(await revoked.json(), {
                  id: assignment.id,
                  revoked: true,
                });
              }
              for (const session of [
                operatorCookie,
                alternateCookie,
                cookie,
                secondCourierCookie,
                adminCookie,
                secondAdminCookie,
              ]) {
                assert.equal(
                  (
                    await request("/api/me", {
                      cookie: session,
                      targetApp: invitations,
                    })
                  ).status,
                  401,
                );
              }
              peer++;
              for (const response of [
                await newCourierLogin(),
                await newAdminLogin("revoked-invited-admin"),
              ]) {
                assert.equal(response.status, 401);
                assert.equal(response.headers.get("set-cookie"), null);
              }
              const { rows: storedAccess } = await pool.query(
                `select u.id,m.role,m.pickup_site_id,
                    (select count(*)::int from shopsure_auth.session s
                      where s."userId"=u.id) as sessions,
                    (select array_agg(action order by id) from shopsure.audit
                      where subject_id=u.id and action in (
                        'staff_assignment_updated','staff_access_revoked'
                      )) as events
                 from shopsure_auth."user" u
                 left join shopsure.memberships m on m.user_id=u.id
                 where u.id=any($1::text[])`,
                [[invitedAdmin.id, user.id, lastOperator.id]],
              );
              assert.deepEqual(
                Object.fromEntries(
                  storedAccess.map(({ id, ...access }) => [id, access]),
                ),
                {
                  [invitedAdmin.id]: {
                    role: null,
                    pickup_site_id: null,
                    sessions: 0,
                    events: ["staff_access_revoked"],
                  },
                  [user.id]: {
                    role: null,
                    pickup_site_id: null,
                    sessions: 0,
                    events: ["staff_access_revoked"],
                  },
                  [lastOperator.id]: {
                    role: "pickup_operator",
                    pickup_site_id: reassigned.scopeId,
                    sessions: 0,
                    events: [
                      "staff_assignment_updated",
                      "staff_assignment_updated",
                    ],
                  },
                },
              );
              for (const staffId of [invitedAdmin.id, user.id]) {
                assert.ok(!(await roster()).some(({ id }) => id === staffId));
              }
              assert.equal(
                (
                  await request("/api/me", {
                    cookie: superadmin,
                    targetApp: invitations,
                  })
                ).status,
                200,
              );
            },
          );
        },
      );
    }
  },
);
