import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { verifyPassword } from "better-auth/crypto";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";
import { openDatabase } from "../src/db.js";
import { migrate } from "../src/migrate.js";
import { insertProvisionedAccount } from "../src/provision-account.js";
import { transaction } from "../src/db.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

test(
  "email codes are single-use and recovery is scoped to the account and workspace",
  { skip: !databaseUrl },
  async (t) => {
    const origin = "http://localhost:3000";
    const operator = "https://operator.example";
    const control = "https://control.example";
    const customer = `customer-${randomUUID()}@example.com`;
    const staff = `staff-${randomUUID()}@example.com`;
    const config = readConfig({
      NODE_ENV: "test",
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_URL: origin,
      BETTER_AUTH_SECRET: randomUUID() + randomUUID(),
      TRUSTED_ORIGINS: `shopsure://,${operator},${control}`,
      STAFF_OPERATOR_ORIGIN: operator,
      STAFF_CONTROL_ORIGIN: control,
      AUTH_EMAIL_OTP_ENABLED: "true",
      AUTH_EMAIL_OTP_SENDER: "shop@example.com",
      AUTH_EMAIL_OTP_RECIPIENTS: `${customer},${staff}`,
      AUTH_EMAIL_OTP_RESEND_KEY: "fixture-provider-token",
    });
    const pool = openDatabase(config);
    t.after(() => pool.end());
    await migrate(pool);
    const staffId = await transaction(pool, async (db) => {
      const id = await insertProvisionedAccount(db, config, {
        name: "Staff fixture",
        email: staff,
        password: randomUUID(),
        role: "admin",
      });
      await db.query(
        `update shopsure_auth."user" set "emailVerified"=true where id=$1`,
        [id],
      );
      return id;
    });
    await pool.query(
      `insert into shopsure_auth.session (id,"expiresAt",token,"userId") values ($1,now() + interval '1 hour',$2,$3)`,
      [randomUUID(), randomUUID(), staffId],
    );
    const messages = [];
    const app = createApp({
      config,
      pool,
      ownerMailTransport: async (_url, init) => {
        messages.push(JSON.parse(init.body));
        return Response.json({ id: randomUUID() });
      },
    });
    const post = (path, body, from) =>
      app.request(new URL(path, origin), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-ShopSure-Request": "1",
          ...(from ? { origin: from } : { "expo-origin": "shopsure://" }),
        },
        body: JSON.stringify(body),
      });
    const signup = "/api/auth/email-signup";
    const staffReset = "/api/auth/staff/email-recovery";
    const customerReset = "/api/auth/email-recovery";
    assert.equal(
      (await post(signup + "/request", { email: customer })).status,
      200,
    );
    const signupCode = messages.at(-1).text.match(/\d{6}/)[0];
    const signupBody = {
      email: customer,
      code: signupCode,
      name: "Customer fixture",
      password: randomUUID(),
    };
    const cooldown = await post(signup + "/request", { email: customer });
    assert.equal(cooldown.status, 200);
    assert.deepEqual(await cooldown.json(), { ok: true });
    assert.equal(messages.length, 1);
    const incorrect = await post(signup + "/confirm", {
      ...signupBody,
      code: signupCode === "000000" ? "000001" : "000000",
    });
    assert.equal(incorrect.status, 403);
    assert.equal((await incorrect.json()).error, "email_code_invalid");
    const signupResponses = await Promise.all([
      post(signup + "/confirm", signupBody),
      post(signup + "/confirm", signupBody),
    ]);
    assert.deepEqual(signupResponses.map((r) => r.status).sort(), [200, 403]);
    assert.equal(
      (
        await pool.query(
          `select "emailVerified" from shopsure_auth."user" where email=$1`,
          [customer],
        )
      ).rows[0].emailVerified,
      true,
    );

    assert.equal(
      (await post(staffReset + "/request", { email: staff }, operator)).status,
      200,
    );
    const reset = {
      email: staff,
      code: messages.at(-1).text.match(/\d{6}/)[0],
      password: randomUUID(),
    };
    assert.equal((await post(customerReset + "/confirm", reset)).status, 403);
    assert.equal(
      (await post(staffReset + "/confirm", reset, control)).status,
      403,
    );
    assert.equal(
      (await post(staffReset + "/confirm", reset, operator)).status,
      200,
    );
    const password = await pool.query(
      `select password from shopsure_auth.account where "userId"=$1`,
      [staffId],
    );
    assert.equal(
      await verifyPassword({
        hash: password.rows[0].password,
        password: reset.password,
      }),
      true,
    );
    assert.equal(
      (
        await pool.query(
          `select id from shopsure_auth.session where "userId"=$1`,
          [staffId],
        )
      ).rowCount,
      0,
    );
    const duplicate = await post(signup + "/request", { email: customer });
    assert.equal(duplicate.status, 200);
    assert.deepEqual(await duplicate.json(), { ok: true });
    assert.equal(messages.length, 2);
    const limited = await post(signup + "/request", { email: customer });
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get("retry-after"), "60");
    assert.equal(messages.length, 2);
  },
);
