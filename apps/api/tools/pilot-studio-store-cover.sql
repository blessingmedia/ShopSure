-- Apply after pilot-store-settings.sql on isolated QA.
begin;
create table shopsure.retailer_store_covers (
  retailer_id uuid primary key references shopsure.retailers(id),
  revision uuid not null,
  image bytea not null check(octet_length(image) between 1 and 2097152)
);
alter table shopsure.retailer_store_covers enable row level security;
alter table shopsure.retailer_store_covers force row level security;
create policy studio_owns_cover on shopsure.retailer_store_covers to shopsure_runtime
  using (retailer_id=nullif(current_setting('shopsure.studio_retailer_id',true),'')::uuid)
  with check (retailer_id=nullif(current_setting('shopsure.studio_retailer_id',true),'')::uuid);
grant select, insert, delete on shopsure.retailer_store_covers to shopsure_runtime;
grant update (revision,image) on shopsure.retailer_store_covers to shopsure_runtime;
commit;
