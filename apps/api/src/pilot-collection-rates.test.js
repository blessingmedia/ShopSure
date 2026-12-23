import assert from "node:assert/strict";
import test from "node:test";
import { Hono } from "hono";
import { HttpError } from "./identity.js";
import { registerPilotCollectionRates } from "./pilot-collection-rates.js";

const path = "/api/admin/pilot-collection-rates";
const tariff = {
  type: "tariff",
  expected_revision: "3fcf756c-6ced-4d7d-94f5-231968f6f50c",
  per_km_milli_minor: 2900,
  base_minor: 0,
  minimum_minor: 0,
};

function createTestApp() {
  const app = new Hono();
  const pool = {
    connect() {
      assert.fail("An untrusted or invalid request reached the database.");
    },
  };
  function validate(schema, value) {
    const result = schema.safeParse(value);
    if (!result.success) throw new HttpError(400, "invalid_input");
    return result.data;
  }
  registerPilotCollectionRates(app, {
    pool,
    identity(c, roles) {
      if (!roles.includes(c.req.header("x-fixture-role")))
        throw new HttpError(403, "access_denied");
      return { role: "admin", userId: "fixture-operator" };
    },
    json: async (c, schema) => validate(schema, await c.req.json()),
    validated: validate,
    staffOrigin: (c) => c.req.header("x-fixture-workspace"),
  });
  app.onError((error, c) => c.json({ code: error.code }, error.status));
  return app;
}

test("only Operations administrators can access collection pricing", async () => {
  const app = createTestApp();
  for (const [workspace, role] of [
    ["operator", "customer"],
    ["operator", "pickup_operator"],
    ["control", "admin"],
    ["control", "superadmin"],
  ]) {
    const headers = {
      "content-type": "application/json",
      "x-fixture-role": role,
      "x-fixture-workspace": workspace,
    };
    for (const [method, body] of [
      ["GET", undefined],
      ["POST", JSON.stringify(tariff)],
    ]) {
      const response = await app.request(path, { method, headers, body });
      assert.equal(response.status, 403);
      assert.deepEqual(await response.json(), { code: "access_denied" });
    }
  }
});

test("collection price changes reject fractional, negative and excessive minor units", async () => {
  const app = createTestApp();
  for (const price of [12.5, -1, 1000001]) {
    const response = await app.request(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-fixture-role": "admin",
        "x-fixture-workspace": "operator",
      },
      body: JSON.stringify({ ...tariff, per_km_milli_minor: price }),
    });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { code: "invalid_input" });
  }
});
