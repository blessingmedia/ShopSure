import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { consumeRegistrationAttempt } from "./customer-registration.js";
import { finishEmailAccess, requestEmailCode } from "./email-access.js";
import { HttpError } from "./identity.js";
import { maxUploadBytes, processImage } from "./storage.js";
import {
  openOnboardingDetails,
  retailerDetails,
  sealOnboardingDetails,
} from "./onboarding-details.js";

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
  revision.extend({
    status: z.literal("approved"),
    pickup_site_id: z.uuid(),
    face_reviewed: z.literal(true).optional(),
    business_name_reviewed: z.literal(true).optional(),
  }),
  revision.extend({
    status: z.enum(["changes_requested", "rejected"]),
    reason: text(400),
  }),
]);
const accessChange = z.discriminatedUnion("action", [
  revision.extend({ action: z.literal("suspend"), reason: text(400) }),
  revision.extend({ action: z.literal("reinstate") }),
]);
const reviewQueue = z
  .strictObject({
    status: z
      .enum([
        "submitted",
        "approved",
        "suspended",
        "changes_requested",
        "rejected",
        "closed",
      ])
      .default("submitted"),
    paged: z.literal("1").optional(),
    after: z
      .string()
      .max(80)
      .transform((value) => value.split("~"))
      .pipe(
        z.tuple([
          z.iso
            .datetime({ precision: 6 })
            .refine((value) => !value.startsWith("0000")),
          z.uuid(),
        ]),
      )
      .optional(),
  })
  .refine(({ paged, after }) => paged || !after);
const editable = "status in ('draft','changes_requested')";
const applicationColumns =
  "id, shop_name, legal_name, status, reason, retailer_id, revision, updated_at, verification_image is not null as has_document";

const pdfMime = "application/pdf";
const isBusinessEvidence = (kind) =>
  kind === "business-registration" || kind === "business-operating";
const hasPdfHeader = (bytes) =>
  /^%PDF-(?:1\.[0-7]|2\.0)[\r\n]$/.test(
    bytes.subarray(0, 9).toString("latin1"),
  );

function onboarding(pool, actor, run) {
  return transaction(pool, async (db) => {
    if (actor.role !== "customer") {
      const { rowCount } = await db.query(
        `select 1 from shopsure.memberships where user_id=$1 and role=$2
         and ($2 <> 'retailer' or retailer_id=$3::uuid) for share`,
        [actor.userId, actor.role, actor.retailerId ?? null],
      );
      if (!rowCount) throw new HttpError(403, "access_denied");
    }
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
  {
    pool,
    identity,
    json,
    validated,
    invalidate,
    catalogueReview = false,
    selfieRequired = false,
    businessDocuments = false,
    businessDocumentsRequired = false,
    studioFulfilment = false,
    syntheticOnly = false,
    queueNotice,
    onboardingSecret,
    retailerEmailAccess,
  },
) {
  const applicant = (c) => identity(c, ["customer"]);
  const reviewer = (c) => identity(c, ["admin", "superadmin"]);
  const shopClosure = businessDocuments && studioFulfilment;
  const retainEvidence = async (db) => {
    if (businessDocuments)
      await db.query(
        "select set_config('shopsure.retain_retailer_evidence','on',true)",
      );
  };
  const applicantPath = "/api/retailer/application";
  const staffPath = "/api/admin/retailer-applications";
  const businessEvidence = businessDocuments
    ? ", business_name, business_registration is not null as has_business_registration, business_operating_document is not null as has_business_operating_document"
    : "";
  const businessReadiness = businessDocumentsRequired
    ? "and business_name is not null and business_registration is not null and business_operating_document is not null"
    : "";
  const detail =
    applicationColumns +
    businessEvidence +
    (businessDocumentsRequired ? ", true as business_documents_required" : "") +
    (shopClosure ? ", true as shop_closure_available" : "") +
    (selfieRequired
      ? ", true as selfie_required, verification_selfie is not null as has_selfie"
      : "") +
    (syntheticOnly ? ", true as synthetic_only" : "");
  const reviewDetail =
    detail +
    (onboardingSecret
      ? ", identity_details is not null as has_identity_details"
      : "");
  const mediaColumn = (kind) => {
    if (kind === "document") return "verification_image";
    if (selfieRequired && kind === "selfie") return "verification_selfie";
    if (businessDocuments && kind === "business-registration")
      return "business_registration";
    if (businessDocuments && kind === "business-operating")
      return "business_operating_document";
    throw new HttpError(404, "not_found");
  };

  app.get(applicantPath + "/requirements", async (c) => {
    const actor = await applicant(c);
    c.header("Cache-Control", "private, no-store");
    const requirements = {
      selfie_required: selfieRequired,
      ...(businessDocumentsRequired && { business_documents_required: true }),
      synthetic_only: syntheticOnly,
      email_code_required: Boolean(retailerEmailAccess),
      email_updates: Boolean(queueNotice),
    };
    if (!onboardingSecret) return c.json(requirements);
    return c.json(
      await onboarding(pool, actor, async (db) => {
        await db.query(
          "select set_config('shopsure.onboarding_customer',$1,true)",
          [actor.userId],
        );
        const {
          rows: [account],
        } = await db.query(
          `select u.email,u.name,p.details,a.identity_details
           from shopsure_auth."user" u
           left join shopsure.customer_onboarding_details p on p.user_id=u.id
           left join shopsure.retailer_applications a
             on a.user_id=u.id and a.status in ('draft','changes_requested')
           where u.id=$1`,
          [actor.userId],
        );
        if (!account) throw new HttpError(401, "authentication_required");
        return {
          ...requirements,
          identity_details: true,
          email: account.email,
          name: account.name,
          contact: openOnboardingDetails(
            onboardingSecret,
            actor.userId,
            "customer",
            account.details,
          ),
          draft: openOnboardingDetails(
            onboardingSecret,
            actor.userId,
            "retailer",
            account.identity_details,
          ),
        };
      }),
    );
  });

  async function emailForSubmission(db, actor, current) {
    const {
      rows: [account],
    } = await db.query(
      `select u.email from shopsure_auth."user" u join shopsure.retailer_applications a on a.user_id=u.id
         where a.user_id=$1 and a.revision=$2 and a.${editable} and u."emailVerified"
           and a.identity_details is not null and a.verification_image is not null
           ${selfieRequired ? "and a.verification_selfie is not null" : ""}
           ${businessReadiness}`,
      [actor.userId, current],
    );
    if (!account) throw new HttpError(409, "application_not_ready");
    const cfg = retailerEmailAccess.config;
    if (
      cfg.AUTH_EMAIL_OTP_PUBLIC !== "true" &&
      !cfg.AUTH_EMAIL_OTP_RECIPIENTS.split(",").some(
        (email) => email.trim().toLowerCase() === account.email.toLowerCase(),
      )
    )
      throw new HttpError(403, "email_not_available");
    return account.email;
  }

  async function limitApplicationCode(c) {
    if (
      !(await consumeRegistrationAttempt(
        pool,
        retailerEmailAccess.peerIp(c) || "unknown",
        "email-access",
      ))
    ) {
      c.header("Retry-After", "60");
      throw new HttpError(429, "email_access_limited");
    }
  }

  if (retailerEmailAccess)
    app.post(applicantPath + "/email-code", async (c) => {
      const actor = await applicant(c);
      c.header("Cache-Control", "no-store");
      const { revision: current } = await json(c, revision);
      await limitApplicationCode(c);
      const email = await onboarding(pool, actor, (db) =>
        emailForSubmission(db, actor, current),
      );
      const notice = await requestEmailCode(pool, retailerEmailAccess.config, {
        email,
        purpose: "retailer-application",
        workspace: current,
      });
      if (notice)
        await retailerEmailAccess.mail(notice).catch(() => {
          retailerEmailAccess.log({
            event: "auth_email_delivery_unconfirmed",
            purpose: "retailer-application",
          });
          throw new HttpError(503, "mail_unconfirmed");
        });
      return c.json({ ok: true });
    });

  app.get(applicantPath, async (c) => {
    const actor = await applicant(c);
    return c.json(
      await onboarding(pool, actor, async (db) => {
        const { rows } = await db.query(
          `select ${detail} from shopsure.retailer_applications where user_id=$1 and status<>'closed'`,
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
      business_name,
      revision: current,
      details,
    } = await json(
      c,
      application.extend({
        ...(onboardingSecret && { details: retailerDetails }),
        ...(businessDocumentsRequired && { business_name: text(160) }),
      }),
    );
    return c.json(
      await onboarding(pool, actor, async (db) => {
        const readDraft = async () => {
          const {
            rows: [row],
          } = await db.query(
            `select ${detail}${onboardingSecret ? ", identity_details" : ""}
             from shopsure.retailer_applications where user_id=$1 and ${editable} for update`,
            [actor.userId],
          );
          if (!row) return null;
          const { identity_details, ...record } = row;
          const previous = onboardingSecret
            ? openOnboardingDetails(
                onboardingSecret,
                actor.userId,
                "retailer",
                identity_details,
              )
            : undefined;
          return { record, sameDetails: isDeepStrictEqual(previous, details) };
        };
        const matches = (draft) =>
          draft?.record.shop_name === shop_name &&
          draft.record.legal_name === legal_name &&
          (!businessDocumentsRequired ||
            draft.record.business_name === business_name) &&
          draft.sameDetails;
        const draft = await readDraft();
        if (matches(draft)) return draft.record;
        const next = randomUUID();
        const values = [actor.userId, shop_name, legal_name, next];
        const {
          rows: [record],
        } =
          draft && current === draft.record.revision
            ? await db.query(
                `update shopsure.retailer_applications
               set shop_name=$2, legal_name=$3, revision=$4, consent_at=now(), updated_at=now()
                 ${
                   businessDocumentsRequired
                     ? `, business_name=$6,
                   business_registration=case when business_name=$6 then business_registration end,
                   business_operating_document=case when business_name=$6 then business_operating_document end`
                     : ""
                 }
               where user_id=$1 and revision=$5 and ${editable} returning ${detail}`,
                [
                  ...values,
                  current,
                  ...(businessDocumentsRequired ? [business_name] : []),
                ],
              )
            : !draft && !current
              ? await db.query(
                  `insert into shopsure.retailer_applications(user_id,shop_name,legal_name,revision,id${businessDocumentsRequired ? ",business_name" : ""})
                 values($1,$2,$3,$4,$5${businessDocumentsRequired ? ",$6" : ""}) on conflict do nothing returning ${detail}`,
                  [
                    ...values,
                    randomUUID(),
                    ...(businessDocumentsRequired ? [business_name] : []),
                  ],
                )
              : { rows: [] };
        if (!record) {
          const latest = await readDraft();
          if (matches(latest)) return latest.record;
          throw new HttpError(409, "application_changed");
        }
        if (onboardingSecret && !draft?.sameDetails) {
          await db.query(
            `update shopsure.retailer_applications
              set identity_details=$1, verification_image=null
              ${selfieRequired ? ", verification_selfie=null" : ""}
              where user_id=$2 and revision=$3`,
            [
              sealOnboardingDetails(
                onboardingSecret,
                actor.userId,
                "retailer",
                details,
              ),
              actor.userId,
              record.revision,
            ],
          );
          record.has_document = false;
          if (selfieRequired) record.has_selfie = false;
        }
        return record;
      }),
    );
  });

  if (shopClosure) {
    app.post(applicantPath + "/:id/close", async (c) => {
      const actor = await applicant(c);
      const id = validated(z.uuid(), c.req.param("id"));
      const { revision: current } = await json(c, revision);
      const result = await onboarding(pool, actor, async (db) => {
        const {
          rows: [record],
        } = await db.query(
          `select retailer_id,status,revision from shopsure.retailer_applications
           where id=$1 and user_id=$2 and status='approved' for update`,
          [id, actor.userId],
        );
        if (!record) {
          const prior = await db.query(
            "select 1 from shopsure.retailer_applications where id=$1 and user_id=$2 and status='closed'",
            [id, actor.userId],
          );
          if (prior.rowCount) return { closed: true };
        }
        if (!record || record.revision !== current)
          throw new HttpError(409, "application_changed");

        // Checkout and Studio acquire a share lock on this row before
        // reserving stock or editing listings. Wait before reading open work.
        await db.query(
          "select id from shopsure.retailers where id=$1 for update",
          [record.retailer_id],
        );
        await db.query(
          "select set_config('shopsure.studio_retailer_id',$1,true)",
          [record.retailer_id],
        );
        const {
          rows: [work],
        } = await db.query(
          `select exists (select 1 from shopsure.pilot_studio_orders where retailer_id=$1 and not closed)
           or exists (select 1 from shopsure.orders where retailer_id=$1
             and status not in ('released','payment_cancelled')) as pending`,
          [record.retailer_id],
        );
        if (work.pending) throw new HttpError(409, "shop_has_open_orders");
        await db.query(
          "update shopsure.retailers set pilot_suspended=true where id=$1",
          [record.retailer_id],
        );
        if (catalogueReview)
          await db.query(
            `update shopsure.products set active=false, pilot_review_state='withdrawn',
             pilot_review_revision=null,pilot_review_reason=null where retailer_id=$1
             and pilot_catalogue and (active or pilot_review_state='pending_review')`,
            [record.retailer_id],
          );
        await db.query(
          "update shopsure.products set active=false where retailer_id=$1 and active",
          [record.retailer_id],
        );
        await db.query(
          `update shopsure.retailer_applications set status='closed', revision=$2,
           evidence_ended_at=now(), updated_at=now() where id=$1`,
          [id, randomUUID()],
        );
        await audit(db, actor.userId, "retailer_shop_closed", id);
        return { closed: true };
      });
      invalidate();
      return c.json(result);
    });
  }

  app.put(applicantPath + "/:kind/:revision", async (c) => {
    const kind = c.req.param("kind");
    if (!businessDocumentsRequired && isBusinessEvidence(kind))
      throw new HttpError(404, "not_found");
    const column = mediaColumn(kind);
    const actor = await applicant(c);
    const current = validated(z.uuid(), c.req.param("revision"));
    if (c.req.header("x-shopsure-request") !== "1")
      throw new HttpError(415, "image_required");
    const draft = await onboarding(pool, actor, (db) =>
      db.query(
        `select 1 from shopsure.retailer_applications
         where user_id=$1 and ${editable}`,
        [actor.userId],
      ),
    );
    if (!draft.rowCount) throw new HttpError(409, "application_changed");
    const bytes = Buffer.from(await c.req.arrayBuffer());
    const mime = c.req.header("content-type");
    let main;
    if (isBusinessEvidence(kind) && mime === pdfMime) {
      if (bytes.byteLength > maxUploadBytes)
        throw new HttpError(413, "body_too_large");
      if (
        !hasPdfHeader(bytes) ||
        !/%%EOF[\t\n\f\r ]*$/.test(bytes.subarray(-1024).toString("latin1"))
      )
        throw new HttpError(415, "unsupported_business_document");
      main = bytes;
    } else {
      ({ main } = await processImage(bytes, mime, { thumbnail: false }));
    }
    return c.json(
      await onboarding(pool, actor, async (db) => {
        const {
          rows: [record],
        } = await db.query(
          `update shopsure.retailer_applications set ${column}=$1, revision=$2, updated_at=now()
         where user_id=$3 and revision=$4 and ${editable} returning ${detail}`,
          [main, randomUUID(), actor.userId, current],
        );
        if (!record) {
          const {
            rows: [uploaded],
          } = await db.query(
            `select ${detail} from shopsure.retailer_applications
             where user_id=$1 and ${editable} and ${column}=$2`,
            [actor.userId, main],
          );
          if (uploaded) return uploaded;
          throw new HttpError(409, "application_changed");
        }
        await audit(db, actor.userId, `retailer_${kind}_updated`, record.id);
        return record;
      }),
    );
  });

  app.post(applicantPath + "/submit", async (c) => {
    const actor = await applicant(c);
    const { revision: current, code } = await json(
      c,
      retailerEmailAccess
        ? revision.extend({ code: z.string().regex(/^\d{6}$/) })
        : revision,
    );
    if (retailerEmailAccess) await limitApplicationCode(c);
    const result = await onboarding(pool, actor, async (db) => {
      if (retailerEmailAccess) {
        const email = await emailForSubmission(db, actor, current);
        const verified = await finishEmailAccess(
          pool,
          retailerEmailAccess.config,
          {
            email,
            code,
            purpose: "retailer-application",
            workspace: current,
          },
          { db },
        );
        // Commit the decremented counter on invalid codes. A valid code,
        // application state and notification commit in the same transaction.
        if (!verified) return null;
      }
      const {
        rows: [record],
      } = await db.query(
        `update shopsure.retailer_applications set status='submitted', reason=null, revision=$1, updated_at=now()
         where user_id=$2 and revision=$3 and ${editable} and verification_image is not null
           ${selfieRequired ? "and verification_selfie is not null" : ""}
           ${onboardingSecret ? "and identity_details is not null" : ""}
           ${businessReadiness}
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
      await queueNotice?.(db, {
        id: record.revision,
        userId: actor.userId,
        purpose: "application",
      });
      return record;
    });
    if (!result) throw new HttpError(403, "email_code_invalid");
    return c.json(result);
  });

  const evidenceAvailable = `(status='submitted' or (
    status in ('changes_requested','approved','suspended','rejected','closed')
    and (evidence_ended_at is null or evidence_ended_at +
      make_interval(days => (select days from shopsure.retailer_evidence_policy where id=1)) > now())
  ))`;

  if (businessDocuments) {
    app.get(staffPath + "/retention", async (c) => {
      const actor = await reviewer(c);
      c.header("Cache-Control", "private, no-store");
      return c.json(
        await onboarding(pool, actor, async (db) => {
          const {
            rows: [policy],
          } = await db.query(
            "select days, revision from shopsure.retailer_evidence_policy where id=1",
          );
          return policy;
        }),
      );
    });

    app.post(staffPath + "/retention", async (c) => {
      const actor = await reviewer(c);
      const input = await json(
        c,
        revision.extend({ days: z.number().int().min(1).max(3650) }),
      );
      return c.json(
        await onboarding(pool, actor, async (db) => {
          const {
            rows: [policy],
          } = await db.query(
            `update shopsure.retailer_evidence_policy
           set days=$1, revision=$2 where id=1 and revision=$3 returning days, revision`,
            [input.days, randomUUID(), input.revision],
          );
          if (!policy)
            throw new HttpError(409, "retailer_evidence_policy_changed");
          await audit(
            db,
            actor.userId,
            "retailer_evidence_retention_changed",
            policy.revision,
          );
          return policy;
        }),
      );
    });
  }

  app.get(staffPath, async (c) => {
    const actor = await reviewer(c);
    const { status, paged, after } = validated(reviewQueue, c.req.query());
    if (
      !businessDocuments &&
      ["changes_requested", "rejected", "closed"].includes(status)
    )
      throw new HttpError(404, "not_found");
    c.header("Cache-Control", "private, no-store");
    const pageSize = 10;
    return c.json(
      await onboarding(pool, actor, async (db) => {
        const { rows } = await db.query(
          `select ${reviewDetail},
            ${businessDocuments ? `${evidenceAvailable} as evidence_available,` : ""}
            to_char(updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as cursor_time
           from shopsure.retailer_applications
           where status=$2 and user_id<>$1
             and ($3::timestamptz is null or (updated_at,id) > ($3::timestamptz,$4::uuid))
           order by updated_at,id limit $5`,
          [
            actor.userId,
            status,
            after?.[0] ?? null,
            after?.[1] ?? null,
            paged ? pageSize + 1 : 50,
          ],
        );
        const items = (paged ? rows.slice(0, pageSize) : rows).map(
          ({ cursor_time, ...row }) => row,
        );
        if (!paged) return items;
        const last = rows[pageSize - 1];
        return {
          items,
          next_cursor:
            rows.length > pageSize ? `${last.cursor_time}~${last.id}` : null,
        };
      }),
    );
  });

  if (onboardingSecret) {
    app.get(staffPath + "/:id/identity", async (c) => {
      const actor = await reviewer(c);
      const id = validated(z.uuid(), c.req.param("id"));
      c.header("Cache-Control", "private, no-store");
      return c.json(
        await onboarding(pool, actor, async (db) => {
          const {
            rows: [record],
          } = await db.query(
            `select user_id, identity_details from shopsure.retailer_applications
             where id=$1 and status='submitted' and user_id<>$2 and identity_details is not null for share`,
            [id, actor.userId],
          );
          if (!record) throw new HttpError(404, "application_not_found");
          const details = openOnboardingDetails(
            onboardingSecret,
            record.user_id,
            "retailer",
            record.identity_details,
          );
          await audit(db, actor.userId, "retailer_identity_details_viewed", id);
          return details;
        }),
      );
    });
  }

  app.get(staffPath + "/:id/:kind", async (c) => {
    const kind = c.req.param("kind");
    const column = mediaColumn(kind);
    const actor = await reviewer(c);
    const id = validated(z.uuid(), c.req.param("id"));
    const doc = await onboarding(pool, actor, async (db) => {
      const {
        rows: [record],
      } = await db.query(
        `select ${column} as image from shopsure.retailer_applications
         where id=$1 and ${businessDocuments ? evidenceAvailable : "status='submitted'"} and user_id<>$2 and ${column} is not null for share`,
        [id, actor.userId],
      );
      if (!record) throw new HttpError(404, "application_not_found");
      await audit(db, actor.userId, `retailer_${kind}_viewed`, id);
      return record.image;
    });
    const pdf = isBusinessEvidence(kind) && hasPdfHeader(doc);
    return new Response(doc, {
      headers: {
        "Content-Type": pdf ? pdfMime : "image/webp",
        ...(pdf && {
          "Content-Disposition": `attachment; filename="${kind}.pdf"`,
          "Content-Security-Policy": "sandbox",
        }),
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
          `select shop_name, user_id ${selfieRequired ? ", verification_selfie is not null as has_selfie" : ""}
           ${businessDocumentsRequired ? ", (business_name is not null and business_registration is not null and business_operating_document is not null) as has_business_evidence" : ""}
         from shopsure.retailer_applications where id=$1 and revision=$2 and status='submitted' and user_id<>$3 for update`,
          [id, input.revision, actor.userId],
        );
        if (!record) throw new HttpError(409, "application_changed");
        const retailerId = input.status === "approved" ? randomUUID() : null;
        if (input.status === "approved") {
          if (
            businessDocumentsRequired &&
            (!record.has_business_evidence || !input.business_name_reviewed)
          )
            throw new HttpError(409, "business_document_review_required");
          if (businessDocumentsRequired)
            await audit(
              db,
              actor.userId,
              "retailer_business_name_match_confirmed",
              id,
            );
          if (selfieRequired && (!record.has_selfie || !input.face_reviewed))
            throw new HttpError(409, "face_review_required");
          if (selfieRequired)
            await audit(
              db,
              actor.userId,
              "retailer_face_comparison_confirmed",
              id,
            );
          const { rowCount } = await db.query(
            `select 1 from shopsure.pickup_sites s where id=$1
             and coalesce((to_jsonb(s)->>'pilot_open')::boolean,true) for share`,
            [input.pickup_site_id],
          );
          if (!rowCount) throw new HttpError(409, "pickup_site_unavailable");
          await db.query(
            "insert into shopsure.retailers(id,display_name,pickup_site_id) values($1,$2,$3)",
            [retailerId, record.shop_name, input.pickup_site_id],
          );
        }
        await retainEvidence(db);
        const {
          rows: [updated],
        } = await db.query(
          `update shopsure.retailer_applications
         set status=$1,reason=$2,retailer_id=$3,revision=$4,updated_at=now(),
             verification_image=case when $1='changes_requested' ${businessDocuments ? "or $1 in ('approved','rejected')" : ""} then verification_image end
             ${businessDocuments ? ", evidence_ended_at=case when $1='rejected' then now() end" : ""}
             ${onboardingSecret ? ", identity_details=case when $1='changes_requested' then identity_details end" : ""}
         where id=$5 returning ${detail}`,
          [input.status, input.reason ?? null, retailerId, randomUUID(), id],
        );
        await audit(
          db,
          actor.userId,
          "retailer_application_" + input.status,
          id,
        );
        const purpose = {
          approved: "approved",
          changes_requested: "correction",
          rejected: "declined",
        }[input.status];
        await queueNotice?.(db, {
          id: updated.revision,
          userId: record.user_id,
          purpose,
        });
        return updated;
      }),
    );
  });

  app.post(staffPath + "/:id/access", async (c) => {
    const actor = await reviewer(c);
    const id = validated(z.uuid(), c.req.param("id"));
    const input = await json(c, accessChange);
    const suspend = input.action === "suspend";
    const result = await onboarding(pool, actor, async (db) => {
      const {
        rows: [record],
      } = await db.query(
        `select retailer_id from shopsure.retailer_applications
         where id=$1 and revision=$2 and user_id<>$3 and status=$4 for update`,
        [id, input.revision, actor.userId, suspend ? "approved" : "suspended"],
      );
      if (!record) throw new HttpError(409, "application_changed");
      await db.query(
        "update shopsure.retailers set pilot_suspended=$2 where id=$1",
        [record.retailer_id, suspend],
      );
      if (suspend) {
        if (catalogueReview) {
          const { rows } = await db.query(
            `update shopsure.products set active=false, pilot_review_state='withdrawn',
             pilot_review_revision=null,pilot_review_reason=null where retailer_id=$1
             and pilot_catalogue and (active or pilot_review_state='pending_review') returning id`,
            [record.retailer_id],
          );
          for (const product of rows) {
            await audit(
              db,
              actor.userId,
              "pilot_product_unpublished",
              product.id,
            );
          }
        }
        await db.query(
          "update shopsure.products set active=false where retailer_id=$1 and active",
          [record.retailer_id],
        );
      }
      await retainEvidence(db);
      const {
        rows: [updated],
      } = await db.query(
        `update shopsure.retailer_applications set status=$2,reason=$3,revision=$4,updated_at=now()
         where id=$1 returning ${detail}`,
        [
          id,
          suspend ? "suspended" : "approved",
          input.reason ?? null,
          randomUUID(),
        ],
      );
      await audit(
        db,
        actor.userId,
        suspend
          ? "retailer_application_suspended"
          : "retailer_application_reinstated",
        id,
      );
      return updated;
    });
    invalidate();
    return c.json(result);
  });
}

export function withPilotRetailer(pool, actor, run) {
  return onboarding(pool, actor, async (db) => {
    let retailerId = actor.retailerId;
    if (actor.role === "customer") {
      const {
        rows: [record],
      } = await db.query(
        "select retailer_id from shopsure.retailer_applications where user_id=$1 and status='approved'",
        [actor.userId],
      );
      retailerId = record?.retailer_id;
    }
    const { rowCount } = await db.query(
      "select 1 from shopsure.retailers where id=$1 and not pilot_suspended for share",
      [retailerId ?? null],
    );
    if (!rowCount) throw new HttpError(403, "retailer_approval_required");
    await db.query(
      "select set_config('shopsure.studio_retailer_id', $1, true)",
      [retailerId],
    );
    return run(db, retailerId);
  });
}

export function requirePilotRetailer(pool, actor) {
  return withPilotRetailer(pool, actor, (_db, retailerId) => retailerId);
}
