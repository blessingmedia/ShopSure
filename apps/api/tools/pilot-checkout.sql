-- Isolated no-money candidate. Apply only to a disposable database.
begin;

create table shopsure.pilot_delivery_rates (
  pickup_site_id uuid not null references shopsure.pickup_sites(id),
  town_key text not null check (town_key <> '' and town_key = lower(trim(town_key))),
  shipping_minor integer not null check (shipping_minor between 0 and 1000000),
  primary key (pickup_site_id, town_key)
);

create table shopsure.pilot_orders (
  id uuid primary key,
  customer_id text not null references shopsure_auth."user"(id),
  checkout_key uuid not null,
  quote_id uuid not null,
  quote_expires_at bigint not null,
  quote_signature text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  canceled_at timestamptz,
  unique (customer_id, checkout_key),
  unique (customer_id, quote_id)
);
create index pilot_orders_customer_recent_idx
  on shopsure.pilot_orders (customer_id, created_at desc, id desc);

alter table shopsure.pilot_orders enable row level security;
alter table shopsure.pilot_orders force row level security;
create policy pilot_order_customer on shopsure.pilot_orders to shopsure_runtime
  using (customer_id = nullif(current_setting('shopsure.customer_id', true), ''))
  with check (customer_id = nullif(current_setting('shopsure.customer_id', true), ''));
grant select, insert on shopsure.pilot_orders to shopsure_runtime;
grant update (canceled_at) on shopsure.pilot_orders to shopsure_runtime;
grant select on shopsure.pilot_delivery_rates to shopsure_runtime;

commit;
