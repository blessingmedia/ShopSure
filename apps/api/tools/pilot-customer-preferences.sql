-- Apply after pilot-customer-state.sql in the isolated candidate.
begin;
create table shopsure.customer_preferences (
  customer_id text primary key references shopsure_auth."user"(id) on delete cascade,
  delivery_town text not null check (char_length(delivery_town) between 1 and 80)
);
alter table shopsure.customer_preferences enable row level security;
alter table shopsure.customer_preferences force row level security;
create policy preferences_customer on shopsure.customer_preferences to shopsure_runtime
  using (customer_id = nullif(current_setting('shopsure.customer_id', true), ''))
  with check (customer_id = nullif(current_setting('shopsure.customer_id', true), ''));
grant select, delete, insert (customer_id, delivery_town), update (delivery_town)
  on shopsure.customer_preferences to shopsure_runtime;
commit;
