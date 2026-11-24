import { randomUUID } from "node:crypto";
import { z } from "zod";
import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";
import { processImage } from "./storage.js";

const text = (max) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}]+$/u);
const application = z.strictObject({
  shop_name: text(100),
  legal_name: text(100),
  adult: z.literal(true),
  consent: z.literal(true),
  revision: z.uuid().optional(),
});
const revision = z.strictObject({ revision: z.uuid() });
const decision = z.discriminatedUnion("status", [
  revision.extend({ status: z.literal("approved"), pickup_site_id: z.uuid() }),
  revision.extend({
    status: z.enum(["changes_requested", "rejected"]),
    reason: text(400),
  }),
]);
const editable = "status in ('draft','changes_requested')";
const detail =
  "id, shop_name, legal_name, status, reason, retailer_id, revision, updated_at, verification_image is not null as has_document";

function onboarding(pool, actor, run) {
  return transaction(pool, async (db) => {
    const setting =
      actor.role === "customer"
        ? "shopsure.applicant_id"
        : "shopsure.onboarding_reviewer_id";
    await db.query("select set_config($1,$2,true)", [setting, actor.userId]);
    return run(db);
  });
}

export function registerPilotRetailer(
  app,
  { pool, identity, json, validated },
) {
  const applicant = (c) => identity(c, ["customer"]);
  const reviewer = (c) => identity(c, ["admin", "superadmin"]);
  const applicantPath = "/api/retailer/application";
  const staffPath = "/api/admin/retailer-applications";

  app.get(applicantPath, async (c) => {
    const actor = await applicant(c);
    return c.json(
      await onboarding(pool, actor, async (db) => {
        const { rows } = await db.query(
          `select ${detail} from shopsure.retailer_applications where user_id=$1`,
          [actor.userId],
        );
        return rows[0] ?? null;
      }),
    );
  });

  app.put(applicantPath, async (c) => {
    const actor = await applicant(c);
    const {
      shop_name,
      legal_name,
      revision: current,
    } = await json(c, application);
    return c.json(
      await onboarding(pool, actor, async (db) => {
        const {
          rows: [record],
        } = await db.query(
          `insert into shopsure.retailer_applications as a(id,user_id,shop_name,legal_name,revision)
         values($1,$2,$3,$4,$5) on conflict(user_id) do update
         set shop_name=excluded.shop_name, legal_name=excluded.legal_name, revision=excluded.revision,
             consent_at=now(), updated_at=now()
         where a.${editable} and a.revision=$6 returning ${detail}`,
          [
            randomUUID(),
            actor.userId,
            shop_name,
            legal_name,
            randomUUID(),
            current ?? null,
          ],
        );
        if (!record) throw new HttpError(409, "application_locked");
        return record;
      }),
    );
  });

  app.put(applicantPath + "/document/:revision", async (c) => {
    const actor = await applicant(c);
    const current = validated(z.uuid(), c.req.param("revision"));
    if (c.req.header("x-shopsure-request") !== "1")
      throw new HttpError(415, "image_required");
    const { main } = await processImage(
      Buffer.from(await c.req.arrayBuffer()),
      c.req.header("content-type"),
      { thumbnail: false },
    );
    return c.json(
      await onboarding(pool, actor, async (db) => {
        const {
          rows: [record],
        } = await db.query(
          `update shopsure.retailer_applications set verification_image=$1, revision=$2, updated_at=now()
         where user_id=$3 and revision=$4 and ${editable} returning ${detail}`,
          [main, randomUUID(), actor.userId, current],
        );
        if (!record) throw new HttpError(409, "application_changed");
        await audit(db, actor.userId, "retailer_document_updated", record.id);
        return record;
      }),
    );
  });

  app.post(applicantPath + "/submit", async (c) => {
    const actor = await applicant(c);
    const { revision: current } = await json(c, revision);
    return c.json(
      await onboarding(pool, actor, async (db) => {
        const {
          rows: [record],
        } = await db.query(
          `update shopsure.retailer_applications set status='submitted', reason=null, revision=$1, updated_at=now()
         where user_id=$2 and revision=$3 and ${editable} and verification_image is not null
         returning ${detail}`,
          [randomUUID(), actor.userId, current],
        );
        if (!record) throw new HttpError(409, "application_not_ready");
        await audit(
          db,
          actor.userId,
          "retailer_application_submitted",
          record.id,
        );
        return record;
      }),
    );
  });

  app.get(staffPath, async (c) => {
    const actor = await reviewer(c);
    return c.json(
      await onboarding(pool, actor, async (db) => {
        const { rows } = await db.query(
          `select ${detail} from shopsure.retailer_applications
         where status='submitted' and user_id<>$1 order by updated_at,id limit 50`,
          [actor.userId],
        );
        return rows;
      }),
    );
  });

  app.get(staffPath + "/:id/document", async (c) => {
    const actor = await reviewer(c);
    const id = validated(z.uuid(), c.req.param("id"));
    const doc = await onboarding(pool, actor, async (db) => {
      const {
        rows: [record],
      } = await db.query(
        `select verification_image from shopsure.retailer_applications
         where id=$1 and status='submitted' and user_id<>$2 and verification_image is not null for share`,
        [id, actor.userId],
      );
      if (!record) throw new HttpError(404, "application_not_found");
      await audit(db, actor.userId, "retailer_document_viewed", id);
      return record.verification_image;
    });
    return new Response(doc, {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  app.post(staffPath + "/:id/decision", async (c) => {
    const actor = await reviewer(c);
    const id = validated(z.uuid(), c.req.param("id"));
    const input = await json(c, decision);
    return c.json(
      await onboarding(pool, actor, async (db) => {
        const {
          rows: [record],
        } = await db.query(
          `select shop_name from shopsure.retailer_applications
         where id=$1 and revision=$2 and status='submitted' and user_id<>$3 for update`,
          [id, input.revision, actor.userId],
        );
        if (!record) throw new HttpError(409, "application_changed");
        const retailerId = input.status === "approved" ? randomUUID() : null;
        if (input.status === "approved") {
          const { rowCount } = await db.query(
            "select 1 from shopsure.pickup_sites where id=$1 for share",
            [input.pickup_site_id],
          );
          if (!rowCount) throw new HttpError(409, "pickup_site_unavailable");
          await db.query(
            "insert into shopsure.retailers(id,display_name,pickup_site_id) values($1,$2,$3)",
            [retailerId, record.shop_name, input.pickup_site_id],
          );
        }
        const {
          rows: [updated],
        } = await db.query(
          `update shopsure.retailer_applications
         set status=$1,reason=$2,retailer_id=$3,revision=$4,updated_at=now(),
             verification_image=case when $1='changes_requested' then verification_image end
         where id=$5 returning ${detail}`,
          [input.status, input.reason ?? null, retailerId, randomUUID(), id],
        );
        await audit(
          db,
          actor.userId,
          "retailer_application_" + input.status,
          id,
        );
        return updated;
      }),
    );
  });
}

export function requirePilotRetailer(pool, actor) {
  if (actor.role === "retailer" && actor.retailerId) return actor.retailerId;
  return onboarding(pool, actor, async (db) => {
    const {
      rows: [record],
    } = await db.query(
      "select retailer_id from shopsure.retailer_applications where user_id=$1 and status='approved'",
      [actor.userId],
    );
    if (!record) throw new HttpError(403, "retailer_approval_required");
    return record.retailer_id;
  });
}
