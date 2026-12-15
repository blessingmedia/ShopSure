-- Apply after pilot-customer-preferences.sql, pilot-checkout.sql and pilot-retailer.sql.
begin;
create table shopsure.customer_notification_reads (
  customer_id text not null references shopsure_auth."user"(id) on delete cascade,
  audit_id bigint not null references shopsure.audit(id) on delete cascade,
  primary key (customer_id, audit_id)
);
alter table shopsure.customer_notification_reads enable row level security;
alter table shopsure.customer_notification_reads force row level security;
create policy notification_reads_customer on shopsure.customer_notification_reads to shopsure_runtime
  using (customer_id = nullif(current_setting('shopsure.customer_id', true), ''))
  with check (customer_id = nullif(current_setting('shopsure.customer_id', true), ''));
grant select, insert (customer_id, audit_id) on shopsure.customer_notification_reads to shopsure_runtime;
commit;
