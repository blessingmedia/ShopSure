import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { audit, customerTransaction, pickupCode } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

import { readShift, roster, workers } from "./staff-shifts.js";
const staff = ["admin", "superadmin"];
export const pilotFulfilmentRoles = [...staff, "deliverer", "pickup_operator"];
const orderReference = /^[a-f0-9]{8}$/i;
const fullReference = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const pilotFulfilmentQuery = z.strictObject({
  paged: z.literal("1"),
  status: z
    .enum([
      "pilot_confirmed",
      "pilot_packed",
      "pilot_assigned",
      "pilot_in_transit",
      "pilot_ready_for_pickup",
      "pilot_released",
      "pilot_delivered",
      "pilot_canceled",
    ])
    .optional(),
  reference: z
    .string()
    .regex(/^[a-f0-9]{8}(?:(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})?$/i)
    .optional(),
  after: z.string().regex(fullReference).optional(),
});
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
  z.strictObject({
    action: z.literal("deliver"),
    code: z.string().regex(/^[0-9a-fA-F]{16}$/),
  }),
]);

const transitions = {
  pack: [staff, "pilot_confirmed", "pilot_packed"],
  assign: [staff, "pilot_packed", "pilot_assigned"],
  dispatch: [["deliverer"], "pilot_assigned", "pilot_in_transit"],
  receive: [["pickup_operator"], "pilot_in_transit", "pilot_ready_for_pickup"],
  release: [["pickup_operator"], "pilot_ready_for_pickup", "pilot_released"],
  deliver: [["deliverer"], "pilot_in_transit", "pilot_delivered"],
};
const fields = `id, status, method, items, centre_id, courier_id,
  (select s.name from shopsure.pickup_sites s where s.id=centre_id) as centre_name`;

export function staffTransaction(pool, actor, run) {
  return transaction(pool, async (db) => {
    const { rowCount } = await db.query(
      "select 1 from shopsure.memberships where user_id=$1 and role=$2 and ($2 <> 'pickup_operator' or pickup_site_id is not distinct from $3::uuid) for share",
      [actor.userId, actor.role, actor.pickupSiteId ?? null],
    );
    if (!rowCount) throw new HttpError(403, "access_denied");
    await db.query(
      "select set_config('shopsure.fulfilment_actor_id',$1,true)",
      [actor.userId],
    );
    return run(db);
  });
}

export function listPilotFulfilment(
  pool,
  actor,
  filters,
  studioFulfilment = false,
  premiumEnabled = false,
  shifts = false,
) {
  if (filters && !staff.includes(actor.role))
    throw new HttpError(403, "access_denied");
  return staffTransaction(pool, actor, async (db) => {
    const shift =
      shifts && workers.includes(actor.role)
        ? await readShift(db, actor.userId)
        : null;
    if (shift) {
      const {
        rows: [profile],
      } = await db.query(
        `select u.name,p.name as centre from shopsure.memberships m
         join shopsure_auth."user" u on u.id=m.user_id
         left join shopsure.pickup_sites p on p.id=m.pickup_site_id
         where m.user_id=$1`,
        [actor.userId],
      );
      Object.assign(shift, profile);
    }
    if (shift && !shift.on_shift) return { orders: [], couriers: [], shift };
    const team = shifts && staff.includes(actor.role) ? await roster(db) : null;
    const pageSize = 25;
    const studioStaff = studioFulfilment && staff.includes(actor.role);
    const showPriority = premiumEnabled && staff.includes(actor.role);
    const orderFields = showPriority ? `${fields}, priority_delivery` : fields;
    const projection = studioStaff
      ? `${orderFields}, (select bool_and(s.ready) from shopsure.pilot_studio_orders s
           where s.id=pilot_pickups.id) as retailer_ready,
          (select string_agg(r.display_name, ', ' order by r.id) from shopsure.pilot_studio_orders s
           join shopsure.retailers r on r.id=s.retailer_id
           where s.id=pilot_pickups.id) as studio_name`
      : orderFields;
    const deliveryPriority = showPriority ? "priority_delivery desc," : "";
    const queuePriority = studioStaff
      ? `case when status='pilot_packed' then 0
              when status='pilot_confirmed' and exists (
                select 1 from shopsure.pilot_studio_orders s
                where s.id=pilot_pickups.id group by s.id having bool_and(s.ready)
              ) then 1 else 2 end,`
      : "";
    const orders = filters
      ? await searchOrders(db, filters, pageSize, projection, showPriority)
      : (
          await db.query(
            `select ${projection}, case when method='delivery' and status='pilot_in_transit'
              and courier_id=$1 then delivery_address end as destination
             from shopsure.pilot_pickups
             order by (status in ('pilot_released','pilot_delivered','pilot_canceled')),
               ${queuePriority} ${deliveryPriority} id limit 100`,
            [actor.role === "deliverer" ? actor.userId : null],
          )
        ).rows;
    const couriers = team
      ? team.filter((row) => row.role === "deliverer")
      : staff.includes(actor.role)
        ? (
            await db.query(
              `select m.user_id as id, u.name from shopsure.memberships m
           join shopsure_auth."user" u on u.id=m.user_id
           where m.role='deliverer' order by u.name,m.user_id limit 100`,
            )
          ).rows
        : [];
    return {
      orders: (filters ? orders.slice(0, pageSize) : orders).map(
        ({ destination, ...order }) =>
          destination ? { ...order, destination } : order,
      ),
      couriers,
      ...(shift && { shift }),
      ...(team && { team }),
      ...(filters && {
        next_cursor: orders[pageSize] ? orders[pageSize - 1].id : null,
      }),
    };
  });
}

async function searchOrders(
  db,
  { status, reference, after },
  pageSize,
  projection,
  showPriority,
) {
  const conditions = [];
  const parameters = [];
  if (status) conditions.push(`status=$${parameters.push(status)}`);
  if (after) {
    const cursor = `$${parameters.push(after)}::uuid`;
    conditions.push(
      showPriority
        ? `(not priority_delivery, id) > (select not p.priority_delivery, p.id from shopsure.pilot_pickups p where p.id=${cursor})`
        : `id>${cursor}`,
    );
  }
  if (reference && orderReference.test(reference)) {
    const lower = parameters.push(`${reference}-0000-0000-0000-000000000000`);
    const upper = parameters.push(`${reference}-ffff-ffff-ffff-ffffffffffff`);
    conditions.push(`id between $${lower}::uuid and $${upper}::uuid`);
  } else if (reference) {
    conditions.push(`id=$${parameters.push(reference)}::uuid`);
  }
  const { rows } = await db.query(
    `select ${projection} from shopsure.pilot_pickups
     ${conditions.length ? `where ${conditions.join(" and ")}` : ""}
     order by ${showPriority ? "priority_delivery desc," : ""} id limit $${parameters.push(pageSize + 1)}`,
    parameters,
  );
  return rows;
}

export function lockPilotOrder(db, id) {
  return db.query(
    "select pg_advisory_xact_lock(40818,hashtext($1::uuid::text))",
    [id],
  );
}

export function advancePilotFulfilment(
  pool,
  secret,
  actor,
  id,
  input,
  studioFulfilment = false,
  shifts = false,
) {
  const [roles, from, to] = transitions[input.action];
  if (!roles.includes(actor.role)) throw new HttpError(403, "access_denied");
  return staffTransaction(pool, actor, async (db) => {
    if (
      shifts &&
      workers.includes(actor.role) &&
      !(await readShift(db, actor.userId)).on_shift
    )
      throw new HttpError(409, "off_shift");
    await lockPilotOrder(db, id);
    const {
      rows: [order],
    } = await db.query(
      `select ${fields} from shopsure.pilot_pickups where id=$1`,
      [id],
    );
    if (!order) throw new HttpError(404, "order_not_found");
    if (input.action === "deliver" && order.method !== "delivery")
      throw new HttpError(409, "pilot_order_transition_conflict");
    if (order.status !== from && order.status !== to)
      throw new HttpError(409, "pilot_order_transition_conflict");
    if (
      (input.action === "release" || input.action === "deliver") &&
      !timingSafeEqual(
        Buffer.from(input.code, "hex"),
        Buffer.from(pickupCode(secret, order.id), "hex"),
      )
    )
      throw new HttpError(409, "invalid_pickup_code");
    if (order.status === to) {
      if (input.action === "assign" && order.courier_id !== input.courier_id)
        throw new HttpError(409, "pilot_order_transition_conflict");
      if (input.action === "release") {
        // Only the operator who committed the release can recover its response.
        const receipt = await db.query(
          `select 1 from shopsure.audit
           where subject_id=$1 and action='pilot_order_released' and actor_id=$2 limit 1`,
          [order.id, actor.userId],
        );
        if (!receipt.rowCount)
          throw new HttpError(409, "pilot_order_transition_conflict");
      }
      return order;
    }
    if (
      studioFulfilment &&
      (input.action === "pack" || input.action === "assign")
    ) {
      const {
        rows: [studio],
      } = await db.query(
        "select bool_and(ready) as ready from shopsure.pilot_studio_orders where id=$1 group by id",
        [id],
      );
      if (studio && !studio.ready)
        throw new HttpError(409, "pilot_studio_not_ready");
    }
    if (input.action === "assign") {
      const { rowCount } = await db.query(
        "select 1 from shopsure.memberships where user_id=$1 and role='deliverer' for share",
        [input.courier_id],
      );
      if (
        !rowCount ||
        (shifts && !(await readShift(db, input.courier_id)).on_shift)
      )
        throw new HttpError(409, "pilot_courier_unavailable");
    }
    const {
      rows: [changed],
    } = await db.query(
      `update shopsure.pilot_pickups set status=$2,courier_id=coalesce($3,courier_id)
       where id=$1 and status=$4 returning ${fields}`,
      [id, to, input.courier_id ?? null, from],
    );
    if (!changed) throw new HttpError(409, "pilot_order_transition_conflict");
    await audit(
      db,
      actor.userId,
      to.replace("pilot_", "pilot_order_"),
      order.id,
    );
    return changed;
  }).catch((error) => {
    if (
      error.code === "P0001" &&
      error.constraint === "pilot_studio_ready_before_pack"
    )
      throw new HttpError(409, "pilot_studio_not_ready");
    throw error;
  });
}

export function readPilotPickupCode(pool, secret, customerId, id) {
  return customerTransaction(pool, customerId, async (db) => {
    const {
      rows: [order],
    } = await db.query(
      "select id,status,method from shopsure.pilot_pickups where id=$1 and customer_id=$2",
      [id, customerId],
    );
    if (!order) throw new HttpError(404, "order_not_found");
    const ready =
      order.method === "delivery"
        ? "pilot_in_transit"
        : "pilot_ready_for_pickup";
    if (order.status !== ready)
      throw new HttpError(409, "pilot_pickup_not_ready");
    return { code: pickupCode(secret, order.id) };
  });
}

export async function listPilotCentres(pool) {
  const { rows } = await pool.query(
    "select id,name,pilot_open as active from shopsure.pickup_sites order by name,id limit 100",
  );
  return rows;
}

export function savePilotCentre(pool, actor, name, id = null, input = null) {
  return staffTransaction(pool, actor, async (db) => {
    if (!id) {
      const id = input.key;
      const { rowCount } = await db.query(
        "insert into shopsure.pickup_sites(id,name) values($1,$2) on conflict(id) do nothing",
        [id, name],
      );
      if (rowCount) await audit(db, actor.userId, "pickup_site_created", id);
      const {
        rows: [centre],
      } = await db.query(
        "select id,name,pilot_open as active from shopsure.pickup_sites where id=$1",
        [id],
      );
      if (centre.name !== name) throw new HttpError(409, "pickup_site_changed");
      return { ...centre, created: Boolean(rowCount) };
    }
    const {
      rows: [current],
    } = await db.query(
      "select id,name,pilot_open as active from shopsure.pickup_sites where id=$1 for update",
      [id],
    );
    if (!current) throw new HttpError(404, "pickup_site_not_found");
    if (current.name === name && current.active === input.active)
      return current;
    if (
      current.name !== input.expected.name ||
      current.active !== input.expected.active
    )
      throw new HttpError(409, "pickup_site_changed");
    if (!input.active && current.active) {
      const {
        rows: [{ in_use }],
      } = await db.query(
        `select (
          exists(select 1 from shopsure.retailers where pickup_site_id=$1)
          or exists(select 1 from shopsure.memberships where pickup_site_id=$1)
          or exists(select 1 from shopsure.orders where pickup_site_id=$1
            and status not in ('released','payment_cancelled'))
          or exists(select 1 from shopsure.demo_orders d where d.pickup_site_id=$1
            and not exists(select 1 from shopsure.demo_order_collections c where c.order_id=d.id))
          or exists(select 1 from shopsure.pilot_pickups where centre_id=$1
            and status not in ('pilot_released','pilot_canceled'))
        ) as in_use`,
        [id],
      );
      if (in_use) throw new HttpError(409, "pickup_site_in_use");
    }
    await db.query(
      "update shopsure.pickup_sites set name=$2,pilot_open=$3 where id=$1",
      [id, name, input.active],
    );
    const event =
      current.active === input.active
        ? "pickup_site_renamed"
        : input.active
          ? "pickup_site_reactivated"
          : "pickup_site_deactivated";
    await audit(db, actor.userId, event, current.id);
    return { id: current.id, name, active: input.active };
  });
}
