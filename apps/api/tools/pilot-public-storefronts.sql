-- Apply after pilot-store-settings.sql.
begin;
create table shopsure.retailer_storefronts (
  retailer_id uuid primary key references shopsure.retailers(id),
  settings_revision uuid not null,
  description text not null check (length(description) <= 1000),
  collections jsonb not null check (jsonb_typeof(collections)='array' and jsonb_array_length(collections)<=12)
);
alter table shopsure.retailer_storefronts enable row level security;
alter table shopsure.retailer_storefronts force row level security;
create policy public_reads_open_storefront on shopsure.retailer_storefronts
  for select to shopsure_runtime using (exists (
    select 1 from shopsure.retailers r where r.id=retailer_id and not r.pilot_suspended
  ));
create policy studio_controls_storefront on shopsure.retailer_storefronts to shopsure_runtime
  using (retailer_id=nullif(current_setting('shopsure.studio_retailer_id',true),'')::uuid)
  with check (retailer_id=nullif(current_setting('shopsure.studio_retailer_id',true),'')::uuid);
grant select, insert, delete on shopsure.retailer_storefronts to shopsure_runtime;
grant update (settings_revision,description,collections) on shopsure.retailer_storefronts to shopsure_runtime;
create index pilot_storefront_listings_idx on shopsure.products(retailer_id,id)
  where active and pilot_catalogue;
commit;
