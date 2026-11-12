import test from "node:test";
import assert from "node:assert/strict";
import { recordSupportRequest } from "../src/services/supportMock.js";

test("support confirms only a successfully persisted local request", () => {
  const values = new Map();
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  try {
    assert.throws(() => recordSupportRequest({ message: "short" }), /at least 8/);
    const request = recordSupportRequest({ topic: "Returns", message: "Demo return question", orderId: "SS-TEST" });
    const saved = JSON.parse(values.get("shopsure-demo-v2-support-requests"));
    assert.equal(saved[0].id, request.id);
    assert.equal(saved[0].orderId, "SS-TEST");
    globalThis.localStorage.setItem = () => { throw Error("Storage blocked"); };
    assert.throws(() => recordSupportRequest({ topic: "Returns", message: "Another demo question" }), /not recorded/);
  } finally {
    delete globalThis.localStorage;
  }
});
