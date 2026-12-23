-- Synthetic queue and history for the isolated staff demo. Provision the two
-- populated accounts and dedicated centre first. No stock or payment is written.
begin;
do $$ begin
  if current_database() <> 'shopsure_qa' then
    raise exception 'Requires isolated shopsure_qa';
  end if;
end $$;
create temporary table demo_fulfilment on commit drop as
with fixtures(n,method,status) as (values
  (1,'pickup','pilot_in_transit'), (2,'pickup','pilot_ready_for_pickup'),
  (3,'pickup','pilot_released'), (4,'delivery','pilot_assigned'),
  (5,'delivery','pilot_in_transit'), (6,'delivery','pilot_delivered'),
  (7,'pickup','pilot_assigned'), (8,'delivery','pilot_assigned')
), accounts as (
  select
    (select id from shopsure_auth."user" where email='studio-redesign-empty-20261221@example.invalid') as buyer,
    (select u.id from shopsure_auth."user" u join shopsure.memberships m on m.user_id=u.id
      where u.email='fulfilment-deliverer-busy-qa@example.invalid' and m.role='deliverer') as deliverer,
    (select m.pickup_site_id from shopsure_auth."user" u join shopsure.memberships m on m.user_id=u.id
      where u.email='fulfilment-pickup-operator-busy-qa@example.invalid' and m.role='pickup_operator'
        and m.pickup_site_id='d761f311-5c62-4555-8a7d-b76ab74c1102') as centre
)
select ('8710'||lpad(n::text,4,'0')||'-5c62-4555-8a7d-b76ab74c1000')::uuid id,
  n,method,status,buyer,deliverer,centre,
  case when method='delivery' then jsonb_build_object('street',n||' QA Fixture Lane','area','QA Fixture','town','Harare') end as address,
  jsonb_build_array(jsonb_build_object('name','QA demo parcel '||n,'quantity',1,'unit_minor',1200+100*n)) as items,
  now()-make_interval(mins => n*17) as placed,
  1200+100*n as subtotal
from fixtures cross join accounts;
do $$ begin
  if exists(select 1 from demo_fulfilment where buyer is null or deliverer is null or centre is null)
  then raise exception 'Synthetic fulfilment identities not provisioned'; end if;
end $$;
insert into shopsure.pilot_orders(id,customer_id,checkout_key,quote_id,quote_expires_at,quote_signature,snapshot,created_at)
select id,buyer,id,id,0,'synthetic-qa-meeting-fulfilment',
  jsonb_build_object('currency','USD','items',items,'subtotal_minor',subtotal,'shipping_minor',0,'total_minor',subtotal,
    'recipient',jsonb_build_object('method',method,'recipient','QA demo buyer','phone','+263 770 000 000','address',address),
    'pickup_site',case when method='pickup' then jsonb_build_object('id',centre,'name','QA meeting centre - populated') end),
  placed from demo_fulfilment on conflict (id) do nothing;
insert into shopsure.pilot_pickups(id,customer_id,centre_id,method,delivery_address,courier_id,items,status)
select id,buyer,case when method='pickup' then centre end,method,address,deliverer,items,status
from demo_fulfilment on conflict (id) do nothing;
select count(*) as scoped_queue_fixtures from demo_fulfilment;
commit;
