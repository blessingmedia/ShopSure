import { z } from "zod";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";
import { audit } from "./commerce.js";

export const term = z
  .string()
  .trim()
  .transform((s) => s.normalize("NFKC").replace(/\s+/gu, " ").trim())
  .pipe(
    z
      .string()
      .min(2)
      .max(48)
      .regex(/^[\p{L}\p{N}][\p{L}\p{N} &'-]*$/u)
      .refine((s) => s.toLowerCase() !== "all"),
  );
const proposed = z.strictObject({ parent: term, child: term });
export const classificationFields = {
  category: term,
  classification_id: z.uuid().optional(),
  proposal: proposed.optional(),
};
const decision = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("approve") }),
  z.strictObject({ action: z.literal("merge"), target: z.uuid() }),
  z.strictObject({
    action: z.literal("decline"),
    reason: z.string().trim().min(1).max(400),
  }),
]);
const same = (key, n) =>
  "lower(regexp_replace(" +
  key +
  ",'[[:space:]-]+','','g'))=lower(regexp_replace($" +
  n +
  "::text,'[[:space:]-]+','','g'))";
async function lock(db) {
  await db.query("select pg_advisory_xact_lock(40818,1)");
}
async function activePair(db, parent, child) {
  const {
    rows: [p],
  } = await db.query(
    "select * from shopsure.classifications where " +
      same("parent", 1) +
      " and " +
      same("child", 2),
    [parent, child],
  );
  return p;
}
// Called inside the existing retailer transaction, before updating a draft.
export async function resolveClassification(db, input, actor) {
  if (input.proposal && input.classification_id)
    throw new HttpError(400, "choose_one_classification");
  if (input.classification_id) {
    const {
      rows: [c],
    } = await db.query(
      "select * from shopsure.classifications where id=$1 and active and parent=$2",
      [input.classification_id, input.category],
    );
    if (!c) throw new HttpError(400, "invalid_classification");
    return [c.parent, c.child, null];
  }
  if (!input.proposal) {
    if (
      input.category &&
      !(
        await db.query(
          "select 1 from shopsure.classifications where parent=$1 and active limit 1",
          [input.category],
        )
      ).rowCount
    )
      throw new HttpError(400, "invalid_category");
    return [input.category ?? null, null, null];
  }
  const { parent, child } = input.proposal;
  if (input.category && input.category !== parent)
    throw new HttpError(400, "invalid_category");
  // A listing edit already owns its product lock. Never wait on a reviewer
  // who may be resolving that same draft.
  if (
    !(await db.query("select pg_try_advisory_xact_lock(40818,1) as acquired"))
      .rows[0].acquired
  )
    throw new HttpError(409, "classification_busy");
  if (await activePair(db, parent, child))
    throw new HttpError(409, "classification_exists");
  const {
    rows: [existing],
  } = await db.query(
    "select id from shopsure.classification_requests where status='pending' and " +
      same("parent", 1) +
      " and " +
      same("child", 2),
    [parent, child],
  );
  const request =
    existing ??
    (
      await db.query(
        "insert into shopsure.classification_requests(parent,child) values($1,$2) returning id",
        [parent, child],
      )
    ).rows[0];
  await audit(db, actor, "classification_requested", request.id);
  return [null, null, request.id];
}
export function registerClassifications(
  app,
  { pool, identity, validated, json, invalidate },
) {
  app.get("/api/classifications", async (c) =>
    c.json(
      (
        await pool.query(
          "select id,parent,child from shopsure.classifications where active order by parent,child",
        )
      ).rows,
    ),
  );
  const path = "/api/admin/classifications";
  app.get(path, async (c) => {
    await identity(c, ["admin", "superadmin"]);
    c.header("Cache-Control", "private, no-store");
    return c.json(
      (
        await pool.query(
          "select id,parent,child from shopsure.classification_requests where status='pending' order by id limit 100",
        )
      ).rows,
    );
  });
  app.post(path + "/:id", async (c) => {
    const actor = await identity(c, ["admin", "superadmin"]);
    const id = validated(z.uuid(), c.req.param("id")),
      body = await json(c, decision);
    const result = await transaction(pool, async (db) => {
      await lock(db);
      const {
        rows: [r],
      } = await db.query(
        "select * from shopsure.classification_requests where id=$1 for update",
        [id],
      );
      if (!r) throw new HttpError(404, "not_found");
      const status = {
        approve: "approved",
        decline: "declined",
        merge: "merged",
      }[body.action];
      if (r.status !== "pending") {
        if (
          r.status === status &&
          (!body.target || body.target === r.resolved) &&
          (!body.reason || body.reason === r.reason)
        )
          return { status };
        throw new HttpError(409, "already_reviewed");
      }
      let target;
      if (body.action === "approve") {
        const parent =
          (
            await db.query(
              "select parent from shopsure.classifications where " +
                same("parent", 1) +
                " limit 1",
              [r.parent],
            )
          ).rows[0]?.parent ?? r.parent;
        if (await activePair(db, parent, r.child))
          throw new HttpError(409, "classification_exists");
        target = (
          await db.query(
            "insert into shopsure.classifications(parent,child) values($1,$2) returning *",
            [parent, r.child],
          )
        ).rows[0];
      } else if (body.action === "merge") {
        target = (
          await db.query(
            "select * from shopsure.classifications where id=$1 and active",
            [body.target],
          )
        ).rows[0];
        if (!target) throw new HttpError(400, "invalid_classification");
      }
      await db.query(
        "update shopsure.classification_requests set status=$2,resolved=$3,reason=$4 where id=$1",
        [id, status, target?.id ?? null, body.reason ?? null],
      );
      if (target)
        await db.query(
          `update shopsure.products set pilot_category=$2,pilot_subcategory=$3,classification_request=null,pilot_details_revision=gen_random_uuid()
 where classification_request=$1 and not active and pilot_review_state not in ('pending_review','published')`,
          [id, target.parent, target.child],
        );
      await audit(db, actor.userId, "classification_" + status, id);
      return { status };
    });
    invalidate();
    return c.json(result);
  });
}
