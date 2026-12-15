import { z } from "zod";
import { customerTransaction } from "./commerce.js";
import { HttpError } from "./identity.js";

const eventId = z
  .string()
  .regex(/^[1-9][0-9]{0,18}$/)
  .refine((value) => value.length < 19 || value <= "9223372036854775807");

async function notificationRows(db, userId, id = null) {
  await db.query("select set_config('shopsure.applicant_id', $1, true)", [
    userId,
  ]);
  const { rows } = await db.query(
    `with subjects as (
      select orders.id::text as id, 'order' as kind from (
        select id from shopsure.pilot_orders where customer_id=$1
        order by created_at desc, id desc limit 100
      ) orders union all
      select id::text, 'application' from shopsure.retailer_applications where user_id=$1
    )
    select a.id::text as id, a.action, a.subject_id, a.occurred_at,
      n.audit_id is not null as read
    from subjects s cross join lateral (
      select id,action,subject_id,occurred_at from shopsure.audit a
      where a.subject_id=s.id and ($2::bigint is null or a.id=$2) and (
        (s.kind='order' and a.action in ('pilot_order_confirmed','pilot_order_ready_for_pickup',
          'pilot_order_released','pilot_order_delivered','pilot_order_canceled'))
        or (s.kind='application' and a.action in ('retailer_application_submitted',
          'retailer_application_changes_requested','retailer_application_approved','retailer_application_rejected',
          'retailer_application_suspended','retailer_application_reinstated'))
      ) order by a.id desc limit 50
    ) a
    left join shopsure.customer_notification_reads n on n.customer_id=$1 and n.audit_id=a.id
    order by a.id desc limit 50`,
    [userId, id],
  );
  return rows;
}

export function registerCustomerNotifications(
  app,
  { pool, identity, json, validated },
) {
  const path = "/api/account/notifications";
  app.get(path, async (c) => {
    const { userId } = await identity(c, ["customer"]);
    return c.json(
      await customerTransaction(pool, userId, (db) =>
        notificationRows(db, userId),
      ),
    );
  });
  app.put(path + "/:id/read", async (c) => {
    const { userId } = await identity(c, ["customer"]);
    const id = validated(eventId, c.req.param("id"));
    await json(c, z.strictObject({}));
    await customerTransaction(pool, userId, async (db) => {
      if (!(await notificationRows(db, userId, id)).length)
        throw new HttpError(404, "notification_not_found");
      await db.query(
        "insert into shopsure.customer_notification_reads (customer_id,audit_id) values ($1,$2) on conflict do nothing",
        [userId, id],
      );
    });
    return c.json({ read: true });
  });
}
