create schema shopsure;

create table shopsure.retailers (
  id uuid primary key, display_name text not null
);
create table shopsure.memberships (
  user_id text primary key references shopsure_auth."user"(id) on delete cascade,
  role text not null check (role in ('customer','retailer','deliverer','pickup_operator','admin','superadmin')),
  retailer_id uuid references shopsure.retailers(id),
  check ((role = 'retailer') = (retailer_id is not null))
);
create table shopsure.products (
  id uuid primary key, retailer_id uuid not null references shopsure.retailers(id),
  name text not null, requires_size boolean not null, active boolean not null default false,
  base_minor integer not null check (base_minor between 1 and 1000000),
  markup_minor integer not null check (markup_minor between 0 and 1000000), image_key text
);
create table shopsure.variants (
  id uuid primary key, product_id uuid not null references shopsure.products(id),
  size text, stock integer not null check (stock >= 0), unique nulls not distinct (product_id,size)
);
create table shopsure.cart_items (
  customer_id text not null references shopsure_auth."user"(id) on delete cascade,
  variant_id uuid not null references shopsure.variants(id),
  quantity integer not null check (quantity between 1 and 10), primary key (customer_id,variant_id)
);
create table shopsure.orders (
  id uuid primary key, customer_id text not null references shopsure_auth."user"(id),
  retailer_id uuid not null references shopsure.retailers(id), checkout_key uuid not null,
  status text not null check (status in ('awaiting_payment','paid','packed','ready_for_pickup','released','payment_cancelled')),
  total_minor integer not null check (total_minor > 0),
  provider_reference text unique, payment_url text,
  created_at timestamptz not null default now(), unique (customer_id,checkout_key)
);
create index orders_retailer_date_idx on shopsure.orders (retailer_id,created_at desc);
create index orders_customer_date_idx on shopsure.orders (customer_id,created_at desc);
create index orders_status_date_idx on shopsure.orders (status,created_at desc);
create index orders_date_idx on shopsure.orders (created_at desc);
create table shopsure.order_items (
  order_id uuid not null references shopsure.orders(id),
  variant_id uuid not null references shopsure.variants(id),
  name text not null, size text, quantity integer not null check (quantity > 0),
  unit_minor integer not null check (unit_minor > 0), primary key (order_id,variant_id)
);
create table shopsure.audit (
  id bigint generated always as identity primary key,
  actor_id text, action text not null, subject_id text not null,
  occurred_at timestamptz not null default now()
);
create index audit_subject_idx on shopsure.audit (subject_id,id desc);
