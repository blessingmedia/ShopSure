-- Rehearse on a disposable schema-009 database. Production grants require DR-195 approval.
grant select on shopsure.exchange_rate_settings, shopsure.exchange_rate_versions to shopsure_runtime;
grant update on shopsure.exchange_rate_settings to shopsure_runtime;
grant insert on shopsure.exchange_rate_versions to shopsure_runtime;
grant select, insert, delete on shopsure.pilot_zwg_quotes to shopsure_runtime;
create policy pilot_zwg_quote_customer on shopsure.pilot_zwg_quotes to shopsure_runtime
  using (customer_id = nullif(current_setting('shopsure.customer_id', true), ''))
  with check (customer_id = nullif(current_setting('shopsure.customer_id', true), ''));
