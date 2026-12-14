import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";
import { readConfig } from "../src/config.js";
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
