create table shopsure.pickup_sites (
  id uuid primary key, name text not null
);
alter table shopsure.retailers add column pickup_site_id uuid references shopsure.pickup_sites(id);
alter table shopsure.memberships add column pickup_site_id uuid references shopsure.pickup_sites(id);
alter table shopsure.memberships add check (pickup_site_id is null or role='pickup_operator');
alter table shopsure.orders add column pickup_site_id uuid references shopsure.pickup_sites(id);
create index orders_pickup_site_date_idx on shopsure.orders (pickup_site_id,created_at desc);
