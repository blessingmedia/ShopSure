-- Isolated candidate. Apply after pilot-fulfilment.sql and before enabling Studio fulfilment.
begin;

-- Bind only new orders. Studio has no access to their recipient or financial snapshot.
create table shopsure.pilot_studio_orders (
  id uuid primary key references shopsure.pilot_pickups(id),
  retailer_id uuid not null references shopsure.retailers(id),
  items jsonb not null check (jsonb_typeof(items)='array' and jsonb_array_length(items)>0),
  ready boolean not null default false,
  closed boolean not null default false
);
create index pilot_studio_orders_queue_idx
  on shopsure.pilot_studio_orders(retailer_id, ready, id) where not closed;

alter table shopsure.pilot_studio_orders enable row level security;
alter table shopsure.pilot_studio_orders force row level security;

create policy pilot_studio_retailer_read on shopsure.pilot_studio_orders for select to shopsure_runtime
  using (retailer_id=nullif(current_setting('shopsure.studio_retailer_id',true),'')::uuid);
create policy pilot_studio_retailer_ready on shopsure.pilot_studio_orders for update to shopsure_runtime
  using (retailer_id=nullif(current_setting('shopsure.studio_retailer_id',true),'')::uuid
    and not ready and not closed)
  with check (retailer_id=nullif(current_setting('shopsure.studio_retailer_id',true),'')::uuid
    and ready and not closed);

create policy pilot_studio_customer_read on shopsure.pilot_studio_orders for select to shopsure_runtime
  using (exists (
    select 1 from shopsure.pilot_pickups p where p.id=pilot_studio_orders.id
      and p.customer_id=nullif(current_setting('shopsure.customer_id',true),'')
  ));
create policy pilot_studio_customer_create on shopsure.pilot_studio_orders for insert to shopsure_runtime
  with check (not ready and not closed and exists (
    select 1 from shopsure.pilot_pickups p where p.id=pilot_studio_orders.id
      and p.customer_id=nullif(current_setting('shopsure.customer_id',true),'')
      and p.status='pilot_confirmed'
      and not exists (
        select 1 from jsonb_array_elements(p.items) item
        left join shopsure.variants v on v.id=(item->>'variant_id')::uuid
        left join shopsure.products product on product.id=v.product_id
        where product.retailer_id is distinct from pilot_studio_orders.retailer_id
      )
  ));
create policy pilot_studio_customer_close on shopsure.pilot_studio_orders for update to shopsure_runtime
  using (not closed and exists (
    select 1 from shopsure.pilot_pickups p where p.id=pilot_studio_orders.id
      and p.customer_id=nullif(current_setting('shopsure.customer_id',true),'')
      and p.status='pilot_canceled'
  ))
  with check (closed and exists (
    select 1 from shopsure.pilot_pickups p where p.id=pilot_studio_orders.id
      and p.customer_id=nullif(current_setting('shopsure.customer_id',true),'')
      and p.status='pilot_canceled'
  ));

create policy pilot_studio_staff_read on shopsure.pilot_studio_orders for select to shopsure_runtime
  using (exists (
    select 1 from shopsure.memberships m
    where m.user_id=nullif(current_setting('shopsure.fulfilment_actor_id',true),'')
      and m.role in ('admin','superadmin')
  ));
create policy pilot_studio_staff_close on shopsure.pilot_studio_orders for update to shopsure_runtime
  using (ready and not closed and exists (
    select 1 from shopsure.memberships m
    where m.user_id=nullif(current_setting('shopsure.fulfilment_actor_id',true),'')
      and m.role in ('admin','superadmin')
  ))
  with check (ready and closed and exists (
    select 1 from shopsure.memberships m
    where m.user_id=nullif(current_setting('shopsure.fulfilment_actor_id',true),'')
      and m.role in ('admin','superadmin')
  ));

grant select on shopsure.pilot_studio_orders to shopsure_runtime;
grant insert (id,retailer_id,items) on shopsure.pilot_studio_orders to shopsure_runtime;
grant update (ready,closed) on shopsure.pilot_studio_orders to shopsure_runtime;

commit;
