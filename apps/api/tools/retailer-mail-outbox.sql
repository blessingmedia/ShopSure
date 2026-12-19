-- Apply after runtime-role.sql before enabling RETAILER_EMAIL_UPDATES_ENABLED.
begin;

create table if not exists shopsure.retailer_mail_outbox (
  id uuid primary key,
  recipient text,
  purpose text not null check (purpose in ('application','approved','correction','declined')),
  queued_at timestamptz not null default statement_timestamp(),
  retry_at timestamptz not null default statement_timestamp(),
  attempts integer not null default 0 check (attempts between 0 and 8),
  sent_at timestamptz,
  failed_at timestamptz
);
create index if not exists retailer_mail_outbox_due
  on shopsure.retailer_mail_outbox(retry_at, queued_at) where recipient is not null;
grant select, insert on shopsure.retailer_mail_outbox to shopsure_runtime;
grant update (recipient, retry_at, attempts, sent_at, failed_at) on shopsure.retailer_mail_outbox to shopsure_runtime;

commit;
