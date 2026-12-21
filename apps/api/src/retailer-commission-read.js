import { z } from "zod";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

const pageSize = 20;
const cursor = z
  .strictObject({
    before: z.iso.datetime().optional(),
    order: z.uuid().optional(),
  })
  .refine(({ before, order }) => Boolean(before) === Boolean(order));

export function registerRetailerCommissionRead(
  app,
  { pool, identity, validated },
) {
  app.get("/api/admin/retailers/:id/commission/orders", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await identity(c, ["admin", "superadmin"]);
    const retailerId = validated(z.uuid(), c.req.param("id"));
    const { before, order } = validated(cursor, c.req.query());
    return c.json(
      await transaction(pool, async (db) => {
        const staff = await db.query(
          "select 1 from shopsure.memberships where user_id=$1 and role=$2 for share",
          [actor.userId, actor.role],
        );
        if (!staff.rowCount) throw new HttpError(403, "access_denied");
        const retailer = await db.query(
          "select id from shopsure.retailers where id=$1",
          [retailerId],
        );
        if (!retailer.rowCount) throw new HttpError(404, "retailer_not_found");
        const { rows } = await db.query(
          `with page as materialized (
           select id,created_at,commission_bps,commission_minor
           from shopsure.orders
           where retailer_id=$1 and commission_minor is not null
             and status in ('paid','packed','ready_for_pickup','released')
             and ($2::timestamptz is null or (created_at,id)<($2::timestamptz,$3::uuid))
           order by created_at desc,id desc limit $4
         )
         select page.id, page.commission_bps, page.commission_minor::text,
           to_char(page.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as placed_at,
           basis.merchandise_minor::text
         from page
         cross join lateral (
           select sum(quantity::numeric * unit_minor) as merchandise_minor
           from shopsure.order_items where order_id=page.id
         ) basis
         order by page.created_at desc,page.id desc`,
          [retailerId, before ?? null, order ?? null, pageSize + 1],
        );
        const items = rows.slice(0, pageSize);
        const last = items.at(-1);
        return {
          items,
          next_cursor:
            rows.length > pageSize
              ? { before: last.placed_at, order: last.id }
              : null,
        };
      }),
    );
  });
}
