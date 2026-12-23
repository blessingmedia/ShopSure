import { randomUUID } from "node:crypto";
import { z } from "zod";
import { transaction } from "./db.js";
import { audit } from "./commerce.js";
import { HttpError } from "./identity.js";
import { requirePilotRetailer, withPilotRetailer } from "./pilot-retailer.js";
import { processImage } from "./storage.js";

const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const interval = z
  .strictObject({ opens: time, closes: time })
  .refine(({ opens, closes }) => opens < closes);
const collection = z.strictObject({
  id: z.uuid(),
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[^\p{Cc}]+$/u),
  product_ids: z
    .array(z.uuid())
    .max(50)
    .refine((ids) => new Set(ids).size === ids.length),
});
const settings = z.strictObject({
  revision: z.uuid().nullable(),
  description: z.string().trim().max(1000),
  pickup_notes: z.string().trim().max(400),
  hours: z.array(interval.nullable()).length(7),
  collections: z
    .array(collection)
    .max(12)
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
    ),
});
const projection = "revision,description,pickup_notes,hours,collections";
const initial = {
  revision: null,
  description: "",
  pickup_notes: "",
  hours: Array(7).fill(null),
  collections: [],
};

function registerStoreCover(app, { path, pool, actorFor, validated }) {
  const cover = path + "/cover";
  app.get(cover, async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await actorFor(c);
    return c.json(
      await withPilotRetailer(pool, actor, async (db, retailerId) => {
        const {
          rows: [record],
        } = await db.query(
          "select revision from shopsure.retailer_store_covers where retailer_id=$1",
          [retailerId],
        );
        return record ?? { revision: null };
      }),
    );
  });
  app.get(cover + "/:revision", async (c) => {
    const actor = await actorFor(c);
    const revision = validated(z.uuid(), c.req.param("revision"));
    return withPilotRetailer(pool, actor, async (db, retailerId) => {
      const {
        rows: [record],
      } = await db.query(
        "select image from shopsure.retailer_store_covers where retailer_id=$1 and revision=$2",
        [retailerId, revision],
      );
      if (!record) throw new HttpError(404, "store_cover_not_found");
      return new Response(record.image, {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    });
  });
  app.put(cover + "/:revision", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await actorFor(c);
    await requirePilotRetailer(pool, actor);
    const expected = validated(
      z.union([z.literal("new"), z.uuid()]),
      c.req.param("revision"),
    );
    if (c.req.header("x-shopsure-request") !== "1")
      throw new HttpError(415, "image_required");
    const { main } = await processImage(
      Buffer.from(await c.req.arrayBuffer()),
      c.req.header("content-type"),
      { thumbnail: false },
    );
    if (main.length > 2 * 1024 * 1024)
      throw new HttpError(413, "body_too_large");
    return c.json(
      await withPilotRetailer(pool, actor, async (db, retailerId) => {
        const revision = randomUUID();
        const values = [retailerId, revision, main];
        const { rowCount } =
          expected === "new"
            ? await db.query(
                "insert into shopsure.retailer_store_covers(retailer_id,revision,image) values($1,$2,$3) on conflict do nothing",
                values,
              )
            : await db.query(
                "update shopsure.retailer_store_covers set revision=$2,image=$3 where retailer_id=$1 and revision=$4",
                [...values, expected],
              );
        if (!rowCount) throw new HttpError(409, "store_cover_changed");
        await audit(db, actor.userId, "retailer_store_cover_saved", retailerId);
        return { revision };
      }),
    );
  });
  app.post(cover + "/:revision/remove", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await actorFor(c);
    const expected = validated(z.uuid(), c.req.param("revision"));
    return c.json(
      await withPilotRetailer(pool, actor, async (db, retailerId) => {
        const { rowCount } = await db.query(
          "delete from shopsure.retailer_store_covers where retailer_id=$1 and revision=$2",
          [retailerId, expected],
        );
        if (!rowCount) throw new HttpError(409, "store_cover_changed");
        await audit(
          db,
          actor.userId,
          "retailer_store_cover_removed",
          retailerId,
        );
        return { revision: null };
      }),
    );
  });
}

export function registerPilotStoreSettings(
  app,
  { pool, identity, json, validated, coverEnabled = false },
) {
  const path = "/api/retailer/studio/store";
  const actorFor = (c) => identity(c, ["customer", "retailer"]);
  if (coverEnabled)
    registerStoreCover(app, { path, pool, actorFor, validated });
  app.get(path, async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await actorFor(c);
    return c.json(
      await withPilotRetailer(pool, actor, async (db, retailerId) => {
        const {
          rows: [record],
        } = await db.query(
          `select ${projection} from shopsure.retailer_store_settings where retailer_id=$1`,
          [retailerId],
        );
        return record ?? initial;
      }),
    );
  });
  app.get("/api/admin/retailers/:id/store", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await identity(c, ["admin", "superadmin"]);
    const id = validated(z.uuid(), c.req.param("id"));
    return c.json(
      await transaction(pool, async (db) => {
        const staff = await db.query(
          "select 1 from shopsure.memberships where user_id=$1 and role=$2 for share",
          [actor.userId, actor.role],
        );
        if (!staff.rowCount) throw new HttpError(403, "access_denied");
        await db.query(
          "select set_config('shopsure.store_settings_reviewer_id',$1,true)",
          [actor.userId],
        );
        const {
          rows: [record],
        } = await db.query(
          "select description,pickup_notes,hours from shopsure.retailer_store_settings where retailer_id=$1",
          [id],
        );
        return { store: record ?? null };
      }),
    );
  });
  app.put(path, async (c) => {
    c.header("Cache-Control", "private, no-store");
    const actor = await actorFor(c);
    const input = await json(c, settings);
    return c.json(
      await withPilotRetailer(pool, actor, async (db, retailerId) => {
        const productIds = [
          ...new Set(input.collections.flatMap((item) => item.product_ids)),
        ];
        if (productIds.length) {
          const { rowCount } = await db.query(
            "select id from shopsure.products where retailer_id=$1 and pilot_catalogue and id=any($2::uuid[])",
            [retailerId, productIds],
          );
          if (rowCount !== productIds.length)
            throw new HttpError(409, "store_collection_product_unavailable");
        }
        const values = [
          retailerId,
          randomUUID(),
          input.description,
          input.pickup_notes,
          JSON.stringify(input.hours),
          JSON.stringify(input.collections),
        ];
        const {
          rows: [record],
        } = input.revision
          ? await db.query(
              `update shopsure.retailer_store_settings set revision=$2,description=$3,pickup_notes=$4,hours=$5,collections=$6
           where retailer_id=$1 and revision=$7 returning ${projection}`,
              [...values, input.revision],
            )
          : await db.query(
              `insert into shopsure.retailer_store_settings(retailer_id,revision,description,pickup_notes,hours,collections)
           values($1,$2,$3,$4,$5,$6) on conflict do nothing returning ${projection}`,
              values,
            );
        if (!record) throw new HttpError(409, "store_settings_changed");
        await audit(
          db,
          actor.userId,
          "retailer_store_settings_saved",
          retailerId,
        );
        return record;
      }),
    );
  });
}
