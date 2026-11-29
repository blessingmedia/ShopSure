import assert from "node:assert/strict";
import test from "node:test";
import { requestJson } from "../services/api-request.js";

test("requestJson returns a valid null response", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json(null));
  assert.equal(await requestJson("https://example.invalid/resource"), null);
});

test("requestJson rejects a malformed successful response", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("{"));
  await assert.rejects(requestJson("https://example.invalid/resource"), {
    code: "unexpected_response",
  });
});
