import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readConfig } from "../src/config.js";
import { openDatabase } from "../src/db.js";
import { migrate } from "../src/migrate.js";
import { manageOwnerBootstrap } from "../src/staff-owner-bootstrap.js";

const databaseUrl = process.env.TEST_OWNER_BOOTSTRAP_DATABASE_URL;

test(
  "clean owner bootstrap rejects expired, revoked and competing claims",
  { skip: !databaseUrl },
  async (t) => {
    const target = new URL(databaseUrl);
    assert.equal(target.hostname, "127.0.0.1");
    assert.equal(target.pathname, "/shopsure_bootstrap_test");
    assert.equal(target.search, "");
    const env = {
      NODE_ENV: "test",
      AUTH_ALLOW_SIGNUP: "false",
      BETTER_AUTH_URL: "http://127.0.0.1:3000",
      BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
      DATABASE_URL: databaseUrl,
    };
    const config = readConfig(env);
    const pool = openDatabase(config);
    t.after(() => pool.end());
    assert.equal(
      (await pool.query("show server_version_num")).rows[0].server_version_num,
      "180007",
    );
    await migrate(pool);
    await pool.query(
      await readFile(
        new URL("../tools/staff-owner-bootstrap.sql", import.meta.url),
        "utf8",
      ),
    );
    await pool.query(`create role shopsure_bootstrap_probe nologin;
    grant usage on schema shopsure to shopsure_bootstrap_probe;`);
    const {
      rows: [grants],
    } = await pool.query(`select
    has_table_privilege('shopsure_bootstrap_probe','shopsure.staff_owner_bootstrap','SELECT') as can_read,
    has_table_privilege('shopsure_bootstrap_probe','shopsure.staff_owner_bootstrap','UPDATE') as can_update`);
    assert.deepEqual(grants, { can_read: false, can_update: false });

    const input = {
      name: "Fixture owner",
      email: "owner@example.invalid",
      password: randomBytes(24).toString("hex"),
    };
    for (const role of ["admin", "superadmin"]) {
      const result = spawnSync(
        process.execPath,
        [fileURLToPath(new URL("../src/provision.js", import.meta.url))],
        {
          env: {
            ...process.env,
            ...env,
            PROVISION_ROLE: role,
            PROVISION_NAME: input.name,
            PROVISION_EMAIL: input.email,
            PROVISION_PASSWORD: input.password,
          },
          encoding: "utf8",
          timeout: 15_000,
        },
      );
      assert.equal(result.status, 1);
      assert.match(result.stderr, /provision_failed/);
    }

    const issue = () =>
      manageOwnerBootstrap(pool, config, "issue", {
        email: "Owner@example.invalid",
      });
    const redeem = (code, fields = {}) =>
      manageOwnerBootstrap(pool, config, "redeem", {
        ...input,
        ...fields,
        code,
      });
    const unavailable = { message: "owner_bootstrap_unavailable" };
    const original = await issue();
    const replacement = await issue();
    await assert.rejects(redeem(original.code), unavailable);
    await assert.rejects(
      redeem(replacement.code, { email: "other@example.invalid" }),
      unavailable,
    );
    await pool.query(
      "update shopsure.staff_owner_bootstrap set expires_at=statement_timestamp()-interval '1 second'",
    );
    await assert.rejects(redeem(replacement.code), unavailable);
    const revoked = await issue();
    await manageOwnerBootstrap(pool, config, "revoke");
    await assert.rejects(redeem(revoked.code), unavailable);

    const final = await issue();
    await pool.query(`alter table shopsure.audit add constraint fixture_bootstrap_failure
    check(action<>'owner_bootstrap_activated')`);
    await assert.rejects(redeem(final.code), { code: "23514" });
    assert.equal(
      (await pool.query('select id from shopsure_auth."user"')).rowCount,
      0,
    );
    await pool.query(
      "alter table shopsure.audit drop constraint fixture_bootstrap_failure",
    );
    const race = await Promise.allSettled([
      redeem(final.code),
      redeem(final.code),
    ]);
    assert.deepEqual(race.map((result) => result.status).sort(), [
      "fulfilled",
      "rejected",
    ]);
    assert.equal(
      race.find((result) => result.status === "rejected").reason.message,
      unavailable.message,
    );
    await assert.rejects(issue(), unavailable);
    await assert.rejects(redeem(final.code), unavailable);
    const {
      rows: [proof],
    } = await pool.query(`select
    (select count(*)::int from shopsure_auth."user") as users,
    (select count(*)::int from shopsure.memberships where role='superadmin') as owners,
    (select count(*)::int from shopsure_auth.account where "providerId"='credential') as accounts,
    (select count(*)::int from shopsure_auth.session) as sessions,
    (select count(*)::int from shopsure.audit where action='owner_bootstrap_activated') as activations,
    exists(select 1 from shopsure.staff_owner_bootstrap where activated_at is not null
      and email is null and code_digest is null and expires_at is null) as consumed`);
    assert.deepEqual(proof, {
      users: 1,
      owners: 1,
      accounts: 1,
      sessions: 0,
      activations: 1,
      consumed: true,
    });
  },
);
