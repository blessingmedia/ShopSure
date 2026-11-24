-- Schema-007 rehearsal candidate. Keep this outside the automatic migrations.
create role shopsure_runtime nologin nosuperuser nocreatedb nocreaterole noreplication nobypassrls;

grant usage on schema shopsure, shopsure_auth, shopsure_migrations to shopsure_runtime;
grant select on all tables in schema shopsure, shopsure_auth to shopsure_runtime;
grant select on shopsure_migrations.applied to shopsure_runtime;

grant insert on shopsure.audit to shopsure_runtime;
grant usage on sequence shopsure.audit_id_seq to shopsure_runtime;
grant insert, update, delete on shopsure.cart_items, shopsure.memberships to shopsure_runtime;
grant insert on shopsure.orders, shopsure.order_items,
  shopsure.demo_orders, shopsure.demo_order_collections to shopsure_runtime;
grant update (status, provider_reference, payment_url, poll_url) on shopsure.orders to shopsure_runtime;
grant update (stage) on shopsure.demo_orders to shopsure_runtime;
grant update (stock) on shopsure.variants to shopsure_runtime;
grant update (base_minor, markup_minor, name, image_key) on shopsure.products to shopsure_runtime;
grant update (display_name) on shopsure.retailers to shopsure_runtime;
-- The runtime verifies the centre under a row lock while provisioning a pickup operator.
grant update (name) on shopsure.pickup_sites to shopsure_runtime;

grant insert, update on shopsure_auth."user", shopsure_auth.account to shopsure_runtime;
grant insert, update, delete on shopsure_auth.session,
  shopsure_auth.verification, shopsure_auth."rateLimit" to shopsure_runtime;
