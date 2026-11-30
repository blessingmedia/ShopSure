-- Apply after runtime-role.sql in the isolated candidate.
begin;
create table shopsure.customer_wishlist (
  customer_id text not null references shopsure_auth."user"(id) on delete cascade,
  product_id uuid not null references shopsure.products(id),
  saved_at timestamptz not null default now(),
  primary key (customer_id, product_id)
);
alter table shopsure.customer_wishlist enable row level security;
alter table shopsure.customer_wishlist force row level security;
create policy wishlist_customer on shopsure.customer_wishlist to shopsure_runtime
  using (customer_id = nullif(current_setting('shopsure.customer_id', true), ''))
  with check (customer_id = nullif(current_setting('shopsure.customer_id', true), ''));
grant select, delete on shopsure.customer_wishlist to shopsure_runtime;
grant insert (customer_id, product_id) on shopsure.customer_wishlist to shopsure_runtime;
commit;
