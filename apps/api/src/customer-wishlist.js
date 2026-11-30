import { z } from "zod";
import { customerPriceMinorSql, customerTransaction } from "./commerce.js";
import { HttpError } from "./identity.js";

const wishlistLimit = 100;
const desiredState = z.strictObject({ saved: z.boolean() });

export function registerCustomerWishlist(
  app,
  { pool, identity, json, validated },
) {
  const path = "/api/account/wishlist";
  app.get(path, async (c) => {
    const { userId } = await identity(c, ["customer"]);
    return c.json(
      await customerTransaction(pool, userId, async (db) => {
        const { rows } = await db.query(
          `select p.id, p.active, case when p.active then p.name else 'Unavailable product' end as name,
          case when p.active then p.image_key end as image_key,
          case when p.active then ${customerPriceMinorSql} end as price_minor
         from shopsure.customer_wishlist w join shopsure.products p on p.id=w.product_id
         where w.customer_id=$1 order by w.saved_at desc,w.product_id limit $2`,
          [userId, wishlistLimit],
        );
        return rows;
      }),
    );
  });

  app.put(path + "/:id", async (c) => {
    const { userId } = await identity(c, ["customer"]);
    const id = validated(z.uuid(), c.req.param("id"));
    const { saved } = await json(c, desiredState);
    await customerTransaction(pool, userId, async (db) => {
      await db.query("select pg_advisory_xact_lock(199,hashtext($1))", [
        userId,
      ]);
      const keys = [userId, id];
      if (!saved) {
        await db.query(
          "delete from shopsure.customer_wishlist where customer_id=$1 and product_id=$2",
          keys,
        );
        return;
      }
      const existing = await db.query(
        "select 1 from shopsure.customer_wishlist where customer_id=$1 and product_id=$2",
        keys,
      );
      if (existing.rowCount) return;
      const product = await db.query(
        "select 1 from shopsure.products where id=$1 and active for share",
        [id],
      );
      if (!product.rowCount) throw new HttpError(404, "product_not_found");
      const { rowCount } = await db.query(
        "select 1 from shopsure.customer_wishlist where customer_id=$1 limit $2",
        [userId, wishlistLimit],
      );
      if (rowCount >= wishlistLimit) throw new HttpError(409, "wishlist_limit");
      await db.query(
        "insert into shopsure.customer_wishlist (customer_id,product_id) values ($1,$2)",
        keys,
      );
    });
    return c.json({ saved });
  });
}
