import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advancePilotFulfilment,
  listPilotFulfilment,
} from "../src/pilot-fulfilment.js";
import { fulfill } from "../src/commerce.js";
import { readShift } from "../src/staff-shifts.js";

// Fail if an off-shift request reaches an order write or discloses the queue.
function offDutyPool(allowPackedOrder = false) {
  return {
    connect: async () => ({
      release() {},
      async query(sql) {
        if (
          ["begin", "commit", "rollback"].includes(sql) ||
          sql.includes("set_config(") ||
          sql.includes("pg_advisory_xact_lock")
        )
          return {};
        if (sql.includes("from shopsure.memberships"))
          return { rowCount: 1, rows: [{ name: "Worker" }] };
        if (sql.includes("from shopsure.staff_shifts")) return { rows: [] };
        if (
          allowPackedOrder &&
          sql.includes("from shopsure.pilot_pickups where id=")
        )
          return { rows: [{ id: "fixture", status: "pilot_packed" }] };
        throw new Error("Unexpected query: " + sql);
      },
    }),
  };
}

for (const [role, action] of [
  ["deliverer", "dispatch"],
  ["pickup_operator", "receive"],
]) {
  test(role + " off shift cannot see or advance pilot orders", async () => {
    const actor = { role, userId: "staff" };
    const pool = offDutyPool();
    const result = await listPilotFulfilment(
      pool,
      actor,
      undefined,
      false,
      false,
      true,
    );
    assert.equal(result.shift.on_shift, false);
    assert.deepEqual(result.orders, []);
    await assert.rejects(
      advancePilotFulfilment(
        pool,
        "",
        actor,
        "fixture",
        { action },
        false,
        true,
      ),
      { code: "off_shift" },
    );
    if (role === "pickup_operator")
      await assert.rejects(
        fulfill(pool, actor, "fixture", "ready", undefined, "", readShift),
        { code: "off_shift" },
      );
  });
}

test("Operations cannot assign a packed order to an off-shift deliverer", async () => {
  await assert.rejects(
    advancePilotFulfilment(
      offDutyPool(true),
      "",
      { role: "admin", userId: "manager" },
      "fixture",
      { action: "assign", courier_id: "staff" },
      false,
      true,
    ),
    { code: "pilot_courier_unavailable" },
  );
});
