create table shopsure.demo_order_collections (
  order_id uuid primary key references shopsure.demo_orders(id),
  collected_by text not null,
  collected_at timestamptz not null default clock_timestamp()
);

revoke all on shopsure.demo_order_collections from public;
