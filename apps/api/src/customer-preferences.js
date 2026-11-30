import { z } from "zod";
import { customerTransaction } from "./commerce.js";
import { HttpError } from "./identity.js";

const town = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^\p{Cc}]+$/u)
  .nullable();
const preference = z.strictObject({ delivery_town: town, expected_town: town });

async function readTown(db, userId) {
  const {
    rows: [result],
  } = await db.query(
    "select delivery_town from shopsure.customer_preferences where customer_id=$1",
    [userId],
  );
  return result?.delivery_town ?? null;
}

export function registerCustomerPreferences(app, { pool, identity, json }) {
  const path = "/api/account/preferences";
  app.get(path, async (c) => {
    const { userId } = await identity(c, ["customer"]);
    const delivery_town = await customerTransaction(pool, userId, (db) =>
      readTown(db, userId),
    );
    return c.json({ delivery_town });
  });
  app.put(path, async (c) => {
    const { userId } = await identity(c, ["customer"]);
    const { delivery_town, expected_town } = await json(c, preference);
    await customerTransaction(pool, userId, async (db) => {
      await db.query("select pg_advisory_xact_lock(205, hashtext($1))", [
        userId,
      ]);
      const current = await readTown(db, userId);
      if (current === delivery_town) return;
      if (current !== expected_town)
        throw new HttpError(409, "preferences_changed");
      if (delivery_town === null) {
        await db.query(
          "delete from shopsure.customer_preferences where customer_id=$1",
          [userId],
        );
        return;
      }
      await db.query(
        `insert into shopsure.customer_preferences (customer_id,delivery_town) values ($1,$2)
         on conflict (customer_id) do update set delivery_town=excluded.delivery_town`,
        [userId, delivery_town],
      );
    });
    return c.json({ delivery_town });
  });
}
