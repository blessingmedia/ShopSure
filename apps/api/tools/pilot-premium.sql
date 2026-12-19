-- Apply after pilot-fulfilment.sql before enabling PILOT_PREMIUM_ENABLED.
begin;

create table if not exists shopsure.premium_entitlements (
  customer_id text primary key references shopsure_auth."user"(id),
  starts_at timestamptz not null default statement_timestamp(),
  ends_at timestamptz not null check (ends_at > starts_at)
);
alter table shopsure.premium_entitlements enable row level security;
drop policy if exists premium_customer_read on shopsure.premium_entitlements;
create policy premium_customer_read on shopsure.premium_entitlements for select to shopsure_runtime
  using (customer_id = nullif(current_setting('shopsure.customer_id', true), ''));
grant select on shopsure.premium_entitlements to shopsure_runtime;
alter table shopsure.pilot_pickups add column if not exists priority_delivery boolean not null default false;
grant insert (priority_delivery) on shopsure.pilot_pickups to shopsure_runtime;

commit;
