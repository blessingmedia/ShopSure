-- Schema-007 rehearsal candidate. Keep this outside the automatic migrations.
begin;

create role shopsure_runtime nologin nosuperuser nocreatedb nocreaterole noreplication nobypassrls;

grant usage on schema shopsure, shopsure_auth, shopsure_migrations to shopsure_runtime;
grant select on shopsure.audit, shopsure.cart_items, shopsure.demo_orders,
  shopsure.demo_order_collections, shopsure.memberships, shopsure.orders,
  shopsure.order_items, shopsure.pickup_sites, shopsure.products, shopsure.retailers,
  shopsure.variants to shopsure_runtime;
grant select on shopsure_auth."user", shopsure_auth.account, shopsure_auth.session,
  shopsure_auth.verification, shopsure_auth."rateLimit" to shopsure_runtime;
grant select on shopsure_migrations.applied to shopsure_runtime;

grant insert (actor_id, action, subject_id) on shopsure.audit to shopsure_runtime;
grant usage on sequence shopsure.audit_id_seq to shopsure_runtime;
grant insert, delete on shopsure.cart_items to shopsure_runtime;
grant update (quantity) on shopsure.cart_items to shopsure_runtime;
grant insert (user_id, role, retailer_id, pickup_site_id),
  update (role, retailer_id, pickup_site_id), delete on shopsure.memberships to shopsure_runtime;
grant insert on shopsure.orders, shopsure.order_items,
  shopsure.demo_orders, shopsure.demo_order_collections to shopsure_runtime;
grant update (status, provider_reference, payment_url, poll_url) on shopsure.orders to shopsure_runtime;
grant update (stage) on shopsure.demo_orders to shopsure_runtime;
grant update (stock) on shopsure.variants to shopsure_runtime;
grant update (base_minor, markup_minor, name, image_key, size_guide) on shopsure.products to shopsure_runtime;
grant update (display_name) on shopsure.retailers to shopsure_runtime;
-- The runtime verifies the centre under a row lock while provisioning a pickup operator.
grant update (name) on shopsure.pickup_sites to shopsure_runtime;

grant insert, update on shopsure_auth."user", shopsure_auth.account to shopsure_runtime;
grant insert, update, delete on shopsure_auth.session,
  shopsure_auth.verification, shopsure_auth."rateLimit" to shopsure_runtime;

-- The API sets this context after Better Auth and customer RBAC, on the same transaction.
-- Keep SQL access and the shared runtime credential inside that trust boundary.
alter table shopsure.cart_items enable row level security;
alter table shopsure.cart_items force row level security;
create policy cart_customer on shopsure.cart_items to shopsure_runtime
  using (customer_id = nullif(current_setting('shopsure.customer_id', true), ''))
  with check (customer_id = nullif(current_setting('shopsure.customer_id', true), ''));

commit;
