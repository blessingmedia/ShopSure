import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { audit, customerTransaction, pickupCode } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

const staff = ["admin", "superadmin"];
export const pilotFulfilmentRoles = [...staff, "deliverer", "pickup_operator"];
export const pilotFulfilmentAction = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("pack") }),
  z.strictObject({
    action: z.literal("assign"),
    courier_id: z.string().min(1).max(128),
  }),
  z.strictObject({ action: z.literal("dispatch") }),
  z.strictObject({ action: z.literal("receive") }),
  z.strictObject({
    action: z.literal("release"),
    code: z.string().regex(/^[0-9a-fA-F]{16}$/),
  }),
]);

const transitions = {
  pack: [staff, "pilot_confirmed", "pilot_packed"],
  assign: [staff, "pilot_packed", "pilot_assigned"],
  dispatch: [["deliverer"], "pilot_assigned", "pilot_in_transit"],
  receive: [["pickup_operator"], "pilot_in_transit", "pilot_ready_for_pickup"],
  release: [["pickup_operator"], "pilot_ready_for_pickup", "pilot_released"],
};
const fields = `id, status, 'pickup' as method, items, centre_id, courier_id,
  (select s.name from shopsure.pickup_sites s where s.id=centre_id) as centre_name`;

function staffTransaction(pool, actor, run) {
  return transaction(pool, async (db) => {
    const { rowCount } = await db.query(
      "select 1 from shopsure.memberships where user_id=$1 and role=$2 for share",
      [actor.userId, actor.role],
    );
    if (!rowCount) throw new HttpError(403, "access_denied");
    await db.query(
      "select set_config('shopsure.fulfilment_actor_id',$1,true)",
      [actor.userId],
    );
    return run(db);
  });
}

export function listPilotFulfilment(pool, actor) {
  return staffTransaction(pool, actor, async (db) => {
    const { rows: orders } = await db.query(
      `select ${fields} from shopsure.pilot_pickups
       order by (status in ('pilot_released','pilot_canceled')), id limit 100`,
    );
    const couriers = staff.includes(actor.role)
      ? (
          await db.query(
            `select m.user_id as id, u.name from shopsure.memberships m
           join shopsure_auth."user" u on u.id=m.user_id
           where m.role='deliverer' order by u.name,m.user_id limit 100`,
          )
        ).rows
      : [];
    return { orders, couriers };
  });
}

export function lockPilotOrder(db, id) {
  return db.query(
    "select pg_advisory_xact_lock(40818,hashtext($1::uuid::text))",
    [id],
  );
}

export function advancePilotFulfilment(pool, secret, actor, id, input) {
  const [roles, from, to] = transitions[input.action];
  if (!roles.includes(actor.role)) throw new HttpError(403, "access_denied");
  return staffTransaction(pool, actor, async (db) => {
    await lockPilotOrder(db, id);
    const {
      rows: [order],
    } = await db.query(
      `select ${fields} from shopsure.pilot_pickups where id=$1`,
      [id],
    );
    if (!order) throw new HttpError(404, "order_not_found");
    if (order.status !== from && order.status !== to)
      throw new HttpError(409, "pilot_order_transition_conflict");
    if (
      input.action === "release" &&
      !timingSafeEqual(
        Buffer.from(input.code, "hex"),
        Buffer.from(pickupCode(secret, order.id), "hex"),
      )
    )
      throw new HttpError(409, "invalid_pickup_code");
    if (order.status === to) {
      if (input.action === "assign" && order.courier_id !== input.courier_id)
        throw new HttpError(409, "pilot_order_transition_conflict");
      return order;
    }
    if (input.action === "assign") {
      const { rowCount } = await db.query(
        "select 1 from shopsure.memberships where user_id=$1 and role='deliverer' for share",
        [input.courier_id],
      );
      if (!rowCount) throw new HttpError(409, "pilot_courier_unavailable");
    }
    const {
      rows: [changed],
    } = await db.query(
      `update shopsure.pilot_pickups set status=$2,courier_id=coalesce($3,courier_id)
       where id=$1 and status=$4 returning ${fields}`,
      [id, to, input.courier_id ?? null, from],
    );
    if (!changed) throw new HttpError(409, "pilot_order_transition_conflict");
    await audit(db, actor.userId, to.replace("pilot_", "pilot_order_"), id);
    return changed;
  });
}

export function readPilotPickupCode(pool, secret, customerId, id) {
  return customerTransaction(pool, customerId, async (db) => {
    const {
      rows: [order],
    } = await db.query(
      "select id,status from shopsure.pilot_pickups where id=$1 and customer_id=$2",
      [id, customerId],
    );
    if (!order) throw new HttpError(404, "order_not_found");
    if (order.status !== "pilot_ready_for_pickup")
      throw new HttpError(409, "pilot_pickup_not_ready");
    return { code: pickupCode(secret, order.id) };
  });
}
