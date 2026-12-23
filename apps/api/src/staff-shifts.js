import { audit } from "./commerce.js";
import { HttpError } from "./identity.js";
import { nextShift } from "./shift-state.js";

export const workers = ["deliverer", "pickup_operator"];

export async function readShift(db, userId, exclusive = false) {
  const { rows } = await db.query(
    `select on_shift,revision,changed_at from shopsure.staff_shifts where user_id=$1 for ${exclusive ? "update" : "share"}`,
    [userId],
  );
  return rows[0] ?? { on_shift: false, revision: null, changed_at: null };
}

export async function setShift(db, actor, input) {
  await db.query("select pg_advisory_xact_lock(hashtextextended($1, 218))", [
    actor.userId,
  ]);
  const current = await readShift(db, actor.userId, true);
  const next = nextShift(current, input);
  if (!next) return current;
  if (next === "conflict") throw new HttpError(409, "shift_changed");
  if (actor.role === "deliverer" && !next.on_shift) {
    // Assignment holds a shared lock on this shift until the order commits.
    const { rowCount } = await db.query(
      `select 1 from shopsure.pilot_pickups where courier_id=$1
         and status in ('pilot_assigned','pilot_in_transit') limit 1`,
      [actor.userId],
    );
    if (rowCount) throw new HttpError(409, "staff_courier_in_use");
  }
  const { rows } = await db.query(
    `insert into shopsure.staff_shifts(user_id,on_shift,revision) values($1,$2,$3)
     on conflict(user_id) do update set on_shift=excluded.on_shift,
       revision=excluded.revision,changed_at=clock_timestamp()
     returning on_shift,revision,changed_at`,
    [actor.userId, next.on_shift, next.revision],
  );
  await audit(
    db,
    actor.userId,
    next.on_shift ? "shift_started" : "shift_ended",
    next.revision,
  );
  return rows[0];
}

export async function roster(db) {
  const { rows } = await db.query(
    `select m.user_id as id,u.name,m.role,p.name as centre,
       coalesce(s.on_shift,false) as on_shift,s.changed_at
     from shopsure.memberships m join shopsure_auth."user" u on u.id=m.user_id
     left join shopsure.staff_shifts s on s.user_id=m.user_id
     left join shopsure.pickup_sites p on p.id=m.pickup_site_id
     where m.role in ('deliverer','pickup_operator')
     order by coalesce(s.on_shift,false) desc,u.name,m.user_id`,
  );
  return rows;
}
