-- Isolated no-money candidate. Apply after pilot-checkout.sql.
begin;

alter table shopsure.pickup_sites add column pilot_open boolean not null default true;
grant insert (id,name), update (pilot_open) on shopsure.pickup_sites to shopsure_runtime;

-- Project only the fields fulfilment needs. Customer contact and quote details stay in pilot_orders.
create table shopsure.pilot_pickups (
  id uuid primary key references shopsure.pilot_orders(id),
  customer_id text not null references shopsure_auth."user"(id),
  centre_id uuid references shopsure.pickup_sites(id),
  method text not null default 'pickup' check (method in ('pickup','delivery')),
  delivery_address jsonb,
  courier_id text references shopsure_auth."user"(id),
  items jsonb not null,
  status text not null default 'pilot_confirmed'
    check (status in ('pilot_confirmed','pilot_packed','pilot_assigned','pilot_in_transit',
      'pilot_ready_for_pickup','pilot_released','pilot_delivered','pilot_canceled')),
  check ((method='pickup') = (centre_id is not null)),
  check ((method='delivery') = (delivery_address is not null)),
  check (method='pickup' or status not in ('pilot_ready_for_pickup','pilot_released')),
  check (method='delivery' or status <> 'pilot_delivered'),
  check ((courier_id is not null) = (status in
    ('pilot_assigned','pilot_in_transit','pilot_ready_for_pickup','pilot_released','pilot_delivered')))
);
-- The provisioning administrator applies this before switching to the runtime login.
insert into shopsure.pilot_pickups(id,customer_id,centre_id,method,delivery_address,items,status)
select id,customer_id,(snapshot->'pickup_site'->>'id')::uuid,
  snapshot->'recipient'->>'method',snapshot->'recipient'->'address',snapshot->'items',
  case when canceled_at is null then 'pilot_confirmed' else 'pilot_canceled' end
from shopsure.pilot_orders;

create index pilot_pickups_by_courier on shopsure.pilot_pickups(courier_id,id);
create index pilot_pickups_by_centre on shopsure.pilot_pickups(centre_id,id);
alter table shopsure.pilot_pickups enable row level security;
alter table shopsure.pilot_pickups force row level security;
create policy pilot_pickup_customer_read on shopsure.pilot_pickups for select to shopsure_runtime
  using (customer_id = nullif(current_setting('shopsure.customer_id', true), ''));
create policy pilot_pickup_customer_create on shopsure.pilot_pickups for insert to shopsure_runtime
  with check (customer_id = nullif(current_setting('shopsure.customer_id', true), '')
    and status='pilot_confirmed' and exists (
      select 1 from shopsure.pilot_orders o
      where o.id=pilot_pickups.id and o.customer_id=pilot_pickups.customer_id
        and (o.snapshot->'pickup_site'->>'id')::uuid is not distinct from pilot_pickups.centre_id
        and o.snapshot->'recipient'->>'method'=pilot_pickups.method
        and o.snapshot->'recipient'->'address' is not distinct from pilot_pickups.delivery_address
        and o.snapshot->'items'=pilot_pickups.items
    ));
create policy pilot_pickup_customer_cancel on shopsure.pilot_pickups for update to shopsure_runtime
  using (customer_id = nullif(current_setting('shopsure.customer_id', true), '') and status='pilot_confirmed')
  with check (customer_id = nullif(current_setting('shopsure.customer_id', true), '') and status='pilot_canceled');
create policy pilot_pickup_staff_read on shopsure.pilot_pickups for select to shopsure_runtime
  using (exists (
    select 1 from shopsure.memberships m
    where m.user_id=nullif(current_setting('shopsure.fulfilment_actor_id', true), '') and (
      m.role in ('admin','superadmin')
      or (m.role='deliverer' and m.user_id=pilot_pickups.courier_id)
      or (m.role='pickup_operator' and m.pickup_site_id=pilot_pickups.centre_id
        and pilot_pickups.status in ('pilot_in_transit','pilot_ready_for_pickup','pilot_released'))
    )
  ));
create policy pilot_pickup_staff_advance on shopsure.pilot_pickups for update to shopsure_runtime
  using (exists (
    select 1 from shopsure.memberships m
    where m.user_id=nullif(current_setting('shopsure.fulfilment_actor_id', true), '') and (
      (m.role in ('admin','superadmin') and pilot_pickups.status in ('pilot_confirmed','pilot_packed'))
      or (m.role='deliverer' and m.user_id=pilot_pickups.courier_id and (
        pilot_pickups.status='pilot_assigned'
        or (pilot_pickups.method='delivery' and pilot_pickups.status='pilot_in_transit')))
      or (m.role='pickup_operator' and m.pickup_site_id=pilot_pickups.centre_id
        and pilot_pickups.status in ('pilot_in_transit','pilot_ready_for_pickup'))
    )
  ))
  with check (exists (
    select 1 from shopsure.memberships m
    where m.user_id=nullif(current_setting('shopsure.fulfilment_actor_id', true), '') and (
      (m.role in ('admin','superadmin') and pilot_pickups.status in ('pilot_packed','pilot_assigned'))
      or (m.role='deliverer' and m.user_id=pilot_pickups.courier_id and (
        pilot_pickups.status='pilot_in_transit'
        or (pilot_pickups.method='delivery' and pilot_pickups.status='pilot_delivered')))
      or (m.role='pickup_operator' and m.pickup_site_id=pilot_pickups.centre_id
        and pilot_pickups.status in ('pilot_ready_for_pickup','pilot_released'))
    )
  ));
grant select on shopsure.pilot_pickups to shopsure_runtime;
grant insert (id,customer_id,centre_id,method,delivery_address,items) on shopsure.pilot_pickups to shopsure_runtime;
grant update (status,courier_id) on shopsure.pilot_pickups to shopsure_runtime;

commit;
