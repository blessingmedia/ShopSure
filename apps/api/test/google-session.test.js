import assert from "node:assert/strict";
import test from "node:test";
import { readConfig } from "../src/config.js";
import { createAuth } from "../src/identity.js";

const config = readConfig({
  NODE_ENV: "test",
  DATABASE_URL: "postgres://localhost/unused",
  BETTER_AUTH_URL: "https://api.example.test",
  BETTER_AUTH_SECRET: "test-only-session-hook-secret-000000000",
  AUTH_GOOGLE_ENABLED: "true",
  GOOGLE_CLIENT_ID: "test-client",
  GOOGLE_CLIENT_SECRET: "test-only",
  PILOT_CHECKOUT_ENABLED: "true",
});
const membershipDatabase = {
  async query(_sql, [userId]) {
    return { rows: userId === "missing" ? [] : [{ role: userId }] };
  },
};
const auth = createAuth(undefined, config, { membershipDatabase });
const before = auth.options.databaseHooks.session.create.before;

for (const context of [
  { path: "/sign-in/social", body: { provider: "google" } },
  { path: "/callback/:id", params: { id: "google" } },
  null,
]) {
  const path = context?.path ?? "unknown route";
  test(`Google requires customer membership on ${path}`, async () => {
    await before({ userId: "customer" }, context);
    for (const userId of [
      "missing",
      "deliverer",
      "pickup_operator",
      "retailer",
      "admin",
      "superadmin",
    ]) {
      await assert.rejects(before({ userId }, context), {
        status: "UNAUTHORIZED",
      });
    }
  });
}

test("email sign-in retains the existing pilot role policy", async () => {
  const context = { path: "/sign-in/email" };
  const ids = ["missing", "customer", "deliverer", "pickup_operator"];
  for (const userId of ids) {
    await before({ userId }, context);
  }
  await assert.rejects(before({ userId: "admin" }, context), {
    status: "UNAUTHORIZED",
  });
});
