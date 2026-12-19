-- Apply after pilot-retailer.sql and runtime-role.sql.
begin;

alter table shopsure.retailer_applications
  add column if not exists identity_details bytea
  check (octet_length(identity_details) between 29 and 4096);
grant update (identity_details) on shopsure.retailer_applications to shopsure_runtime;

create table if not exists shopsure.customer_onboarding_details (
  user_id text primary key references shopsure_auth."user"(id) on delete cascade,
  details bytea not null check (octet_length(details) between 29 and 4096)
);
alter table shopsure.customer_onboarding_details enable row level security;
alter table shopsure.customer_onboarding_details force row level security;
create policy customer_onboarding_own_record on shopsure.customer_onboarding_details
  for all to shopsure_runtime
  using (user_id = nullif(current_setting('shopsure.onboarding_customer', true), ''))
  with check (user_id = nullif(current_setting('shopsure.onboarding_customer', true), ''));
grant select, insert on shopsure.customer_onboarding_details to shopsure_runtime;

commit;
