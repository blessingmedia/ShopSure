import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

export const scopedRoles = ["retailer", "pickup_operator"];
const managedRoles = [...scopedRoles, "admin", "deliverer"];

export async function staffAccess(pool, governance = false) {
  const [staff, retailers, centres] = await Promise.all([
    pool.query(
      `select m.user_id as id, u.name, m.role, m.xmin::text as version,
      coalesce(m.retailer_id, m.pickup_site_id) as "scopeId",
      coalesce(r.display_name, s.name) as "scopeName"
      from shopsure.memberships m join shopsure_auth."user" u on u.id=m.user_id
      left join shopsure.retailers r on r.id=m.retailer_id
      left join shopsure.pickup_sites s on s.id=m.pickup_site_id
      where m.role=any($1::text[]) order by u.name,m.user_id limit 100`,
      [governance ? managedRoles : scopedRoles],
    ),
    pool.query(
      "select id, display_name as name from shopsure.retailers order by name,id limit 100",
    ),
    pool.query(
      `select id, name from shopsure.pickup_sites
       ${governance ? "where pilot_open" : ""} order by name,id limit 100`,
    ),
  ]);
  return {
    assignments: staff.rows,
    retailers: retailers.rows,
    centres: centres.rows,
  };
}

export function changeStaffAccess(
  pool,
  actor,
  id,
  { role, scopeId, expectedVersion },
  governance = false,
) {
  return transaction(pool, async (db) => {
    const actorRole = await db.query(
      "select 1 from shopsure.memberships where user_id=$1 and role='superadmin' for share",
      [actor],
    );
    if (!actorRole.rowCount) throw new HttpError(403, "access_denied");
    const {
      rows: [current],
    } = await db.query(
      `select role, retailer_id, pickup_site_id, xmin::text as version
       from shopsure.memberships where user_id=$1 and role=any($2::text[]) for update`,
      [id, governance ? managedRoles : scopedRoles],
    );
    if (!current) throw new HttpError(404, "scoped_assignment_not_found");
    if (current.version !== expectedVersion)
      throw new HttpError(409, "staff_assignment_changed");

    const revoking = role === "revoke";
    if (!revoking && !scopedRoles.includes(current.role))
      throw new HttpError(403, "access_denied");
    if (governance) {
      await db.query(
        "select set_config('shopsure.fulfilment_actor_id',$1,true)",
        [actor],
      );
      if (current.role === "deliverer") {
        const active = await db.query(
          `select 1 from shopsure.pilot_pickups where courier_id=$1
             and status in ('pilot_assigned','pilot_in_transit') limit 1`,
          [id],
        );
        if (active.rowCount) throw new HttpError(409, "staff_courier_in_use");
      }
      await protectPickupAssignment(
        db,
        id,
        current.pickup_site_id,
        role === "pickup_operator" ? scopeId : null,
      );
    }
    let result = { id, revoked: true };
    if (revoking) {
      await db.query("delete from shopsure.memberships where user_id=$1", [id]);
    } else {
      const retailer = role === "retailer";
      if (retailer || !governance) {
        const { rowCount } = await db.query(
          retailer
            ? "select id from shopsure.retailers where id=$1"
            : `select id from shopsure.pickup_sites s where id=$1
               and coalesce((to_jsonb(s)->>'pilot_open')::boolean,true) for share`,
          [scopeId],
        );
        if (!rowCount) throw new HttpError(422, "staff_scope_not_found");
      }
      if (
        current.role === role &&
        (current.retailer_id ?? current.pickup_site_id) === scopeId
      )
        return { id, role, scopeId, version: current.version };
      const {
        rows: [{ version }],
      } = await db.query(
        `update shopsure.memberships set role=$2, retailer_id=$3, pickup_site_id=$4
         where user_id=$1 returning xmin::text as version`,
        [id, role, retailer ? scopeId : null, retailer ? null : scopeId],
      );
      result = { id, role, scopeId, version };
    }
    await db.query('delete from shopsure_auth.session where "userId"=$1', [id]);
    await audit(
      db,
      actor,
      revoking ? "staff_access_revoked" : "staff_assignment_updated",
      id,
    );
    return result;
  });
}

async function protectPickupAssignment(db, operatorId, source, destination) {
  if (!source && !destination) return;
  const { rows: sites } = await db.query(
    `select id,pilot_open from shopsure.pickup_sites
     where id=any($1::uuid[]) order by id for update`,
    [[source, destination].filter(Boolean)],
  );
  if (
    destination &&
    !sites.some(({ id, pilot_open }) => id === destination && pilot_open)
  )
    throw new HttpError(422, "staff_scope_not_found");
  if (!source || source === destination) return;
  const {
    rows: [{ needsCoverage }],
  } = await db.query(
    `select not exists(select 1 from shopsure.memberships
         where role='pickup_operator' and pickup_site_id=$1 and user_id<>$2)
       and (exists(select 1 from shopsure.pilot_pickups where centre_id=$1
          and status not in ('pilot_released','pilot_canceled'))
         or exists(select 1 from shopsure.orders where pickup_site_id=$1
          and status not in ('released','payment_cancelled'))
         or exists(select 1 from shopsure.demo_orders d where d.pickup_site_id=$1
          and not exists(select 1 from shopsure.demo_order_collections c where c.order_id=d.id)))
       as "needsCoverage"`,
    [source, operatorId],
  );
  if (needsCoverage) throw new HttpError(409, "staff_centre_in_use");
}
