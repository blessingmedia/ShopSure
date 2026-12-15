-- Isolated retailer catalogue candidate. Apply after pilot-retailer.sql.
begin;

alter table shopsure.variants add column colour text;
alter table shopsure.variants drop constraint variants_product_id_size_key;
create unique index pilot_variant_options on shopsure.variants
  (product_id, lower(size), lower(colour)) nulls not distinct;
alter table shopsure.products add column pilot_catalogue boolean not null default false;
alter table shopsure.products add column pilot_blocked boolean not null default false;
alter table shopsure.products add check (not (active and pilot_blocked));
create table shopsure.pilot_product_photos (
  key uuid primary key,
  product_id uuid not null references shopsure.products(id),
  digest text not null,
  position integer not null check (position between 1 and 6),
  main bytea not null check (octet_length(main) between 1 and 5242880),
  thumb bytea not null check (octet_length(thumb) between 1 and 524288),
  unique(product_id, digest),
  unique(product_id, position) deferrable initially deferred
);

create function shopsure.require_pilot_gallery() returns trigger language plpgsql
set search_path = pg_catalog as $$
begin
  if new.active and (
    (select count(*) from shopsure.pilot_product_photos where product_id=new.id) < 2
    or new.image_key is distinct from (
      select key::text from shopsure.pilot_product_photos
      where product_id=new.id order by position limit 1
    )
  ) then
    raise exception 'pilot catalogue requires a valid gallery and cover' using errcode='23514';
  end if;
  return new;
end;
$$;
create trigger pilot_gallery_publish
before insert or update of active,image_key on shopsure.products
for each row when (new.pilot_catalogue) execute function shopsure.require_pilot_gallery();

create function shopsure.require_draft_gallery() returns trigger language plpgsql
set search_path = pg_catalog as $$
declare
  published boolean;
begin
  select active into published from shopsure.products
    where id=coalesce(new.product_id,old.product_id) and pilot_catalogue for update;
  if published is distinct from false then
    raise exception 'pilot gallery can be edited only on drafts' using errcode='23514';
  end if;
  return case when tg_op='DELETE' then old else new end;
end;
$$;
create trigger pilot_gallery_edit
before insert or update or delete on shopsure.pilot_product_photos
for each row execute function shopsure.require_draft_gallery();

grant select, insert, delete on shopsure.pilot_product_photos to shopsure_runtime;
grant update (position) on shopsure.pilot_product_photos to shopsure_runtime;
grant insert (id, retailer_id, name, requires_size, base_minor, markup_minor, pilot_catalogue)
  on shopsure.products to shopsure_runtime;
grant insert (id, product_id, size, colour, stock) on shopsure.variants to shopsure_runtime;
grant update (pilot_blocked) on shopsure.products to shopsure_runtime;

-- Public media can read published photos. Draft galleries require the retailer
-- scope resolved by the API and set locally on its Studio transaction.
alter table shopsure.pilot_product_photos enable row level security;
alter table shopsure.pilot_product_photos force row level security;
create policy public_product_photos on shopsure.pilot_product_photos for select to shopsure_runtime
  using (exists (
    select 1 from shopsure.products p where p.id=product_id and p.active
  ));
create policy studio_product_photos on shopsure.pilot_product_photos to shopsure_runtime
  using (exists (
    select 1 from shopsure.products p where p.id=product_id
      and p.retailer_id=(select nullif(current_setting('shopsure.studio_retailer_id', true), '')::uuid)
  ));

commit;
