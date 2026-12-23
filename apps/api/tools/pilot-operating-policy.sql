begin;
create table if not exists shopsure.pilot_operating_policy (
  singleton boolean primary key default true check (singleton),
  revision uuid not null default gen_random_uuid(),
  signup_country char(2) not null check (signup_country ~ '^[A-Z]{2}$'),
  signup_cities text[] not null check (cardinality(signup_cities) between 1 and 40),
  manual_product_review boolean not null
);
alter table shopsure.pilot_operating_policy
  add column if not exists application_fee_minor integer not null default 600 check (application_fee_minor between 0 and 1000000),
  add column if not exists monthly_fee_minor integer not null default 900 check (monthly_fee_minor between 0 and 1000000);
insert into shopsure.pilot_operating_policy (signup_country, signup_cities, manual_product_review)
values ('ZW', array['Harare','Norton','Chegutu','Kadoma','Kwekwe','Gweru'], false)
on conflict do nothing;
grant select on shopsure.pilot_operating_policy to shopsure_runtime;
grant update (revision,signup_country,signup_cities,manual_product_review,application_fee_minor,monthly_fee_minor)
  on shopsure.pilot_operating_policy to shopsure_runtime;
alter table shopsure.retailer_mail_outbox drop constraint if exists retailer_mail_outbox_purpose_check;
alter table shopsure.retailer_mail_outbox add constraint retailer_mail_outbox_purpose_check
  check (purpose in ('application','approved','correction','declined','product'));
commit;
