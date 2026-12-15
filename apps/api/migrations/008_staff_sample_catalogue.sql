set local lock_timeout = '3s';

alter table shopsure.products
  add column sample_created boolean not null default false,
  add column sample_archived_at timestamptz;

alter table shopsure.variants
  add column sample_sku text,
  add column sample_size text,
  add column sample_colour text,
  add column sample_base_minor integer check (sample_base_minor between 1 and 1000000),
  add column sample_revision integer not null default 0,
  add constraint sample_variant_options check (
    (sample_sku is null and sample_size is null and sample_colour is null and sample_base_minor is null and sample_revision = 0)
    or
    (sample_sku is not null and sample_sku ~ '^[A-Z0-9][A-Z0-9_-]{0,39}$'
      and sample_colour is not null and sample_revision > 0)
  );

create unique index variants_sample_sku_idx on shopsure.variants (sample_sku)
  where sample_sku is not null;

create unique index variants_sample_options_idx
  on shopsure.variants (product_id, lower(sample_size), lower(sample_colour))
  nulls not distinct where sample_sku is not null;
