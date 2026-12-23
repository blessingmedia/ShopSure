import { transaction } from "./db.js";
import { randomUUID } from "node:crypto";

export async function queueRemovedProductNotice(
  db,
  config,
  retailerId,
  reviewerId,
) {
  await db.query(
    "select set_config('shopsure.onboarding_reviewer_id',$1,true)",
    [reviewerId],
  );
  const {
    rows: [owner],
  } = await db.query(
    `select user_id from shopsure.retailer_applications
     where retailer_id=$1 and status='approved' limit 1`,
    [retailerId],
  );
  if (owner)
    await queueRetailerNotice(db, config, {
      id: randomUUID(),
      userId: owner.user_id,
      purpose: "product",
    });
}

export async function queueRetailerNotice(db, config, { id, userId, purpose }) {
  const recipients = config.AUTH_EMAIL_OTP_RECIPIENTS.split(",").map((value) =>
    value.trim().toLowerCase(),
  );
  await db.query(
    `insert into shopsure.retailer_mail_outbox(id, recipient, purpose)
     select $1, lower(email), $3 from shopsure_auth."user" where id=$2
       and (($4::boolean and "emailVerified") or lower(email)=any($5::text[]))
     on conflict(id) do nothing`,
    [
      id,
      userId,
      purpose,
      config.AUTH_EMAIL_OTP_PUBLIC === "true" ||
        config.QA_OPERATING_POLICY_ENABLED === "true",
      recipients,
    ],
  );
}

export async function deliverRetailerNotices(pool, mail) {
  // Stay inside the provider's 24-hour idempotency window even after a restart.
  const deliveries = await transaction(pool, async (db) => {
    await db.query(`update shopsure.retailer_mail_outbox set recipient=null, failed_at=statement_timestamp()
      where recipient is not null and retry_at<=statement_timestamp()
        and (attempts>=8 or queued_at<statement_timestamp()-interval '20 hours')`);
    const { rows } = await db.query(`with due as (
      select id from shopsure.retailer_mail_outbox where recipient is not null
        and attempts<8 and queued_at>=statement_timestamp()-interval '20 hours'
        and retry_at<=statement_timestamp()
      order by queued_at,id limit 5 for update skip locked
    ) update shopsure.retailer_mail_outbox jobs
      set attempts=jobs.attempts+1, retry_at=statement_timestamp()+interval '5 minutes'
      from due where jobs.id=due.id returning jobs.id, jobs.recipient, jobs.purpose`);
    return rows;
  });
  for (const { id, recipient, purpose } of deliveries) {
    try {
      await mail({ id, email: recipient, purpose });
    } catch {
      continue;
    }
    await pool.query(
      `update shopsure.retailer_mail_outbox
      set recipient=null, sent_at=statement_timestamp() where id=$1 and recipient is not null`,
      [id],
    );
  }
}
