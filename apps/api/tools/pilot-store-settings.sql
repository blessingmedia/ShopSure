-- Apply after pilot-retailer.sql and pilot-catalogue.sql in isolated QA first.
begin;
create table shopsure.retailer_store_settings (
  retailer_id uuid primary key references shopsure.retailers(id),
  revision uuid not null,
  description text not null check (length(description) <= 1000),
  pickup_notes text not null check (length(pickup_notes) <= 400),
  hours jsonb not null check (jsonb_typeof(hours)='array' and jsonb_array_length(hours)=7),
  collections jsonb not null check (jsonb_typeof(collections)='array' and jsonb_array_length(collections)<=12)
);
alter table shopsure.retailer_store_settings enable row level security;
alter table shopsure.retailer_store_settings force row level security;
create policy studio_owns_settings on shopsure.retailer_store_settings to shopsure_runtime
  using (retailer_id=nullif(current_setting('shopsure.studio_retailer_id',true),'')::uuid)
  with check (retailer_id=nullif(current_setting('shopsure.studio_retailer_id',true),'')::uuid);
create policy operations_reads_store_settings on shopsure.retailer_store_settings
  for select to shopsure_runtime using (exists (
    select 1 from shopsure.memberships
    where user_id=nullif(current_setting('shopsure.store_settings_reviewer_id',true),'')
      and role in ('admin','superadmin')
  ));
grant select, insert on shopsure.retailer_store_settings to shopsure_runtime;
grant update (revision,description,pickup_notes,hours,collections) on shopsure.retailer_store_settings to shopsure_runtime;
commit;
