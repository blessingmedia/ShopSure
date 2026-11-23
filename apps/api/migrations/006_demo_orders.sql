create table shopsure.demo_orders (
  id uuid primary key,
  request_key uuid not null unique,
  variant_id uuid not null references shopsure.variants(id),
  retailer_id uuid not null references shopsure.retailers(id),
  pickup_site_id uuid not null references shopsure.pickup_sites(id),
  product_name text not null,
  size text,
  quantity integer not null check (quantity between 1 and 10),
  unit_minor integer not null check (unit_minor between 1 and 2000000),
  stage text not null default 'queued' check (stage in ('queued','packed','ready_for_pickup')),
  created_at timestamptz not null default now()
);

create index demo_orders_date_idx on shopsure.demo_orders(created_at desc,id desc);
create index demo_orders_variant_idx on shopsure.demo_orders(variant_id);
create index demo_orders_retailer_idx on shopsure.demo_orders(retailer_id);
create index demo_orders_site_idx on shopsure.demo_orders(pickup_site_id);
revoke all on shopsure.demo_orders from public;
