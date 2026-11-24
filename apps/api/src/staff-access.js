import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

export const scopedRoles = ["retailer", "pickup_operator"];

export async function staffAccess(pool) {
  const [staff, retailers, centres] = await Promise.all([
    pool.query(
      `select m.user_id as id, u.name, m.role, m.xmin::text as version,
      coalesce(m.retailer_id, m.pickup_site_id) as "scopeId",
      coalesce(r.display_name, s.name) as "scopeName"
      from shopsure.memberships m join shopsure_auth."user" u on u.id=m.user_id
      left join shopsure.retailers r on r.id=m.retailer_id
      left join shopsure.pickup_sites s on s.id=m.pickup_site_id
      where m.role=any($1::text[]) order by u.name,m.user_id limit 100`,
      [scopedRoles],
    ),
    pool.query(
      "select id, display_name as name from shopsure.retailers order by name,id limit 100",
    ),
    pool.query(
      "select id, name from shopsure.pickup_sites order by name,id limit 100",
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
) {
  return transaction(pool, async (db) => {
    const {
      rows: [current],
    } = await db.query(
      `select role, retailer_id, pickup_site_id, xmin::text as version
       from shopsure.memberships where user_id=$1 and role=any($2::text[]) for update`,
      [id, scopedRoles],
    );
    if (!current) throw new HttpError(404, "scoped_assignment_not_found");
    if (current.version !== expectedVersion)
      throw new HttpError(409, "staff_assignment_changed");

    const revoking = role === "revoke";
    let result = { id, revoked: true };
    if (revoking) {
      await db.query("delete from shopsure.memberships where user_id=$1", [id]);
    } else {
      const retailer = role === "retailer";
      const { rowCount } = await db.query(
        retailer
          ? "select id from shopsure.retailers where id=$1"
          : `select id from shopsure.pickup_sites s where id=$1
             and coalesce((to_jsonb(s)->>'pilot_open')::boolean,true) for share`,
        [scopeId],
      );
      if (!rowCount) throw new HttpError(422, "staff_scope_not_found");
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
