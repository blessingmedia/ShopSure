import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";
import {
  googleAccountOrigin,
  pilotStaffInvitationsEnabled,
  readConfig,
} from "../src/config.js";
import { createAuth } from "../src/identity.js";

const config = readConfig({
  NODE_ENV: "test",
  DATABASE_URL: "postgres://localhost/fixture",
  BETTER_AUTH_URL: "https://api.example.invalid",
  BETTER_AUTH_SECRET: "synthetic-test-configuration-not-for-use",
  AUTH_GOOGLE_ENABLED: "true",
  GOOGLE_CLIENT_ID: "test-client",
  GOOGLE_CLIENT_SECRET: "test-only",
});

test("Google cannot create an unenrolled customer even with explicit signup", () => {
  assert.equal(config.socialProviders.google.disableSignUp, true);
});

test("customer OAuth cannot implicitly link a matching email or affect staff", async () => {
  const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
  try {
    const customer = createAuth(pool, config);
    const staff = createAuth(pool, config, { staff: true });
    assert.equal(staff.options.socialProviders, undefined);
    assert.equal(
      customer.options.account?.accountLinking?.disableImplicitLinking,
      true,
    );
    const context = await customer.$context;
    const google = context.socialProviders.find(
      (provider) => provider.id === "google",
    );
    assert.equal(google.options.disableSignUp, true);
  } finally {
    await pool.end();
  }
});

test("Google stays restricted to QA without the live native opt-in", () => {
  const qa = {
    NODE_ENV: "production",
    DATABASE_URL: "postgres://localhost/fixture",
    BETTER_AUTH_SECRET: "synthetic-test-configuration-not-for-use",
    AUTH_GOOGLE_ENABLED: "true",
    GOOGLE_CLIENT_ID: "test-client",
    GOOGLE_CLIENT_SECRET: "test-only",
    BETTER_AUTH_URL: "https://shopsure-qa-api.fixture.easypanel.host",
    TRUSTED_ORIGINS: "shopsure-pilotci://",
  };
  assert.ok(readConfig(qa).socialProviders.google);
  assert.equal(readConfig(qa).QA_CATALOGUE_CATEGORIES_ENABLED, "false");
  const qaCatalogue = { ...qa, QA_CATALOGUE_CATEGORIES_ENABLED: "true" };
  const browseConfig = readConfig(qaCatalogue);
  assert.equal(browseConfig.QA_CATALOGUE_CATEGORIES_ENABLED, "true");
  assert.equal(browseConfig.PILOT_CATALOGUE_ENABLED, "false");
  assert.equal(browseConfig.PILOT_CHECKOUT_ENABLED, "false");
  assert.throws(
    () => readConfig({ ...qaCatalogue, AUTH_GOOGLE_ENABLED: "false" }),
    /isolated HTTPS QA/,
  );
  for (const override of [
    { BETTER_AUTH_URL: "https://shopsure-api.fixture.easypanel.host" },
    {
      BETTER_AUTH_URL:
        "https://shopsure-investor-v2-api.fixture.easypanel.host",
    },
    { TRUSTED_ORIGINS: "shopsure://" },
    { TRUSTED_ORIGINS: "shopsure-pilotci://,https://staff.example.invalid" },
    {
      AUTH_APPLE_ENABLED: "true",
      APPLE_CLIENT_ID: "fixture",
      APPLE_CLIENT_SECRET: "fixture",
    },
  ]) {
    assert.throws(
      () => readConfig({ ...qaCatalogue, ...override }),
      /isolated HTTPS QA/,
    );
  }
});

test("opted-in native Google keeps both production staff workspaces off OAuth", () => {
  const live = {
    NODE_ENV: "production",
    DATABASE_URL: "postgres://localhost/fixture",
    BETTER_AUTH_URL: "https://api.example.invalid",
    BETTER_AUTH_SECRET: "synthetic-test-configuration-not-for-use",
    STAFF_OPERATOR_ORIGIN: "https://operator.example.invalid",
    STAFF_CONTROL_ORIGIN: "https://control.example.invalid",
    TRUSTED_ORIGINS:
      "shopsure://,https://operator.example.invalid,https://control.example.invalid",
    INTERNAL_RELEASE_ENABLED: "true",
    AUTH_GOOGLE_LIVE_NATIVE_ENABLED: "true",
    AUTH_GOOGLE_ENABLED: "true",
    GOOGLE_CLIENT_ID: "test-client",
    GOOGLE_CLIENT_SECRET: "test-only",
    TURNSTILE_SECRET_KEY: "test-staff-challenge-secret",
    PILOT_CHECKOUT_ENABLED: "true",
    PILOT_STAFF_INVITATIONS_ENABLED: "true",
  };
  const configured = readConfig(live);
  assert.equal(googleAccountOrigin(configured), "shopsure://");
  assert.equal(pilotStaffInvitationsEnabled(configured), true);
  assert.equal(configured.socialProviders.google.disableSignUp, true);
  assert.throws(() =>
    readConfig({
      ...live,
      TRUSTED_ORIGINS: live.TRUSTED_ORIGINS.replace(
        "shopsure://",
        "shopsure-pilotci://",
      ),
    }),
  );
  assert.throws(() =>
    readConfig({ ...live, AUTH_GOOGLE_LIVE_NATIVE_ENABLED: "false" }),
  );
});
