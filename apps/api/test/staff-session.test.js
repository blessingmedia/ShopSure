import assert from "node:assert/strict";
import test from "node:test";
import { requireIdentity } from "../src/identity.js";

function fixture(role, active = true) {
  const reads = [];
  const auth = {
    api: {
      getSession(input) {
        reads.push(input.query);
        return { session: { id: "session-id" }, user: { id: "user-id" } };
      },
    },
  };
  const activity = [];
  const database = {
    async query(sql, values) {
      if (sql.startsWith("select role")) return { rows: [{ role }] };
      assert.match(sql, /update shopsure_auth\.session/);
      activity.push(values);
      return { rowCount: active ? 1 : 0 };
    },
  };
  const authorize = (allowed = [role]) =>
    requireIdentity(auth, database, new Headers(), allowed, true, true);
  return { reads, activity, authorize };
}

test("internal staff requests enforce role-specific idle and absolute limits", async () => {
  for (const [role, idleMinutes] of [
    ["admin", 30],
    ["superadmin", 15],
    ["deliverer", 30],
  ]) {
    const { reads, activity, authorize } = fixture(role);
    assert.equal((await authorize()).role, role);
    assert.deepEqual(reads, [{ disableRefresh: true }]);
    assert.deepEqual(activity, [["session-id", "user-id", role, idleMinutes]]);
  }
});

test("expired or revoked staff sessions fail and denied roles do not extend activity", async () => {
  const expired = fixture("admin", false);
  await assert.rejects(expired.authorize(), { status: 401 });

  const denied = fixture("admin");
  await assert.rejects(denied.authorize(["superadmin"]), { status: 403 });
  assert.deepEqual(denied.activity, []);
});

test("customer sessions retain Better Auth refresh without staff activity writes", async () => {
  const { reads, activity, authorize } = fixture("customer");
  assert.equal((await authorize()).role, "customer");
  assert.deepEqual(reads, [{ disableRefresh: true }, undefined]);
  assert.deepEqual(activity, []);
});
