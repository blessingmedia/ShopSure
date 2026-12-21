-- Run only as the isolated QA owner after provisioning the two synthetic customer accounts.
-- Requires psql variables empty_email, volume_email and cleanup (false by default).
\if :{?cleanup}
\else
\set cleanup false
\endif
begin;
do $$ begin
  if current_database() <> 'shopsure_qa' then raise exception 'Isolated shopsure_qa required'; end if;
end $$;
create temporary table studio_fixture (id uuid primary key, application_id uuid, email text, shop text, volume int) on commit drop;
insert into studio_fixture values
 ('f136180a-fdc0-4414-9db1-42a892da1901','f136180a-fdc0-4414-9db1-42a892da2901',:'empty_email','Studio QA Empty',0),
 ('f136180a-fdc0-4414-9db1-42a892da1902','f136180a-fdc0-4414-9db1-42a892da2902',:'volume_email','Studio QA Volume',1248);
do $$ begin
  if exists (
    select 1 from studio_fixture f
    left join shopsure_auth."user" u on u.email=f.email
    left join shopsure.memberships m on m.user_id=u.id
    left join shopsure.retailer_applications a on a.user_id=u.id
    left join shopsure.retailers r on r.id=f.id
    where f.email not like 'studio-redesign-%@example.invalid'
       or m.role is distinct from 'customer'
       or (a.id is not null and (a.id<>f.application_id or a.retailer_id is distinct from f.id))
       or (r.id is not null and r.display_name<>f.shop)
  ) then raise exception 'Synthetic fixture account or ownership check failed'; end if;
end $$;
\if :cleanup
-- Remove untouched no-money queue fixtures only. Refuse cleanup if Operations advanced one.
do $$ begin
  if exists (
    select 1 from shopsure.pilot_studio_orders s join shopsure.pilot_pickups p on p.id=s.id
    where s.retailer_id='f136180a-fdc0-4414-9db1-42a892da1902'
      and s.id in (select ('8100' || lpad(n::text,4,'0') || '-fdc0-4414-9db1-42a892da3199')::uuid from generate_series(1,38) n)
      and p.status<>'pilot_confirmed'
  ) then raise exception 'Some QA queue fixtures advanced. Review them before cleanup'; end if;
end $$;
create temporary table studio_fixture_cleanup_ids on commit drop as
select s.id from shopsure.pilot_studio_orders s
where s.retailer_id='f136180a-fdc0-4414-9db1-42a892da1902'
  and s.id in (select ('8100' || lpad(n::text,4,'0') || '-fdc0-4414-9db1-42a892da3199')::uuid from generate_series(1,38) n);
delete from shopsure.pilot_studio_orders where id in (select id from studio_fixture_cleanup_ids);
delete from shopsure.pilot_pickups where id in (select id from studio_fixture_cleanup_ids);
delete from shopsure.pilot_orders where id in (select id from studio_fixture_cleanup_ids);
delete from shopsure.retailer_store_covers where retailer_id in (select id from studio_fixture);
delete from shopsure.pilot_product_photos photo using shopsure.products p, studio_fixture f
 where photo.product_id=p.id and p.retailer_id=f.id and not p.active and p.name like 'Studio QA draft %';
delete from shopsure.variants v using shopsure.products p, studio_fixture f
 where v.product_id=p.id and p.retailer_id=f.id and not p.active and p.name like 'Studio QA draft %';
delete from shopsure.products p using studio_fixture f
 where p.retailer_id=f.id and not p.active and p.name like 'Studio QA draft %';
-- Account, audit and application history remain available for QA review.
\else
insert into shopsure.retailers(id,display_name,pickup_site_id)
select id,shop,(select p.id from shopsure.pickup_sites p where p.pilot_open order by p.id limit 1)
from studio_fixture on conflict (id) do nothing;
insert into shopsure.retailer_applications(id,user_id,shop_name,legal_name,status,retailer_id,revision)
select f.application_id,u.id,f.shop,'Synthetic Studio QA account','approved',f.id,gen_random_uuid()
from studio_fixture f join shopsure_auth."user" u on u.email=f.email on conflict (id) do nothing;
insert into shopsure.products(id,retailer_id,name,requires_size,base_minor,markup_minor,pilot_catalogue,pilot_category,pilot_description)
select overlay(overlay(md5(f.id::text || ':' || n::text) placing '4' from 13) placing 'a' from 17)::uuid,f.id,
       'Studio QA draft ' || lpad(n::text,4,'0'), false,1000+n,0,true,'Accessories','Synthetic private inventory for the Studio paging test.'
from studio_fixture f cross join lateral generate_series(1,f.volume) n on conflict (id) do nothing;
insert into shopsure.variants(id,product_id,size,colour,stock)
select overlay(overlay(md5(p.id::text || ':variant') placing '4' from 13) placing 'a' from 17)::uuid,p.id,null,'Blue',mod(row_number,20)::int
from studio_fixture f join lateral (
  select id, row_number() over(order by name) from shopsure.products
  where retailer_id=f.id and not active and name like 'Studio QA draft %'
) p on true on conflict (id) do nothing;
with sample(name,n) as (
  select value,position from unnest(array['Black Crescent Shoulder Bag','Tan Leather Tote','Ivory Mini Bag','Burgundy Satchel','Blue Crossbody','Woven Shopper','Olive Carryall','Ivory Flap Handbag','Blue Round Handbag','Black Quilted Handbag','Cognac Tote','Brown Lock Handbag','Black Satchel','Cream Arched Handbag','Wine Flap Handbag','Navy Tote','Classic Leather Handbag','Quilted Chain Handbag','Everyday Tote Bag']) with ordinality sample(value,position)
)
update shopsure.products product
set name='Studio QA draft ' || lpad(sample.n::text,4,'0') || ' - ' || sample.name
from studio_fixture f,sample
where product.retailer_id=f.id and not product.active
  and product.id=overlay(overlay(md5(f.id::text || ':' || sample.n::text) placing '4' from 13) placing 'a' from 17)::uuid
  and product.name='Studio QA draft ' || lpad(sample.n::text,4,'0');
-- A historical visual fixture for the isolated no-money queue. Real checkout,
-- payment confirmation, reservation and stock deduction are exercised separately.
create temporary table studio_qa_queue on commit drop as
select ('8100' || lpad(n::text,4,'0') || '-fdc0-4414-9db1-42a892da3199')::uuid as id,
       n,volume.id as retailer_id, buyer.id as customer_id, store.pickup_site_id,
       now()-make_interval(days => (n-1)/8, mins => 11*n) as placed,
       product.base_minor,
       jsonb_build_array(jsonb_build_object('variant_id',variant.id,'name',product.name,
        'colour',variant.colour,'size',variant.size,'quantity',1,'unit_minor',product.base_minor)) as items
from generate_series(1,38) n
cross join studio_fixture volume
join shopsure.retailers store on store.id=volume.id
join shopsure.products product on product.retailer_id=volume.id
  and product.id=overlay(overlay(md5(volume.id::text || ':' || (1+((n-1)%19))::text) placing '4' from 13) placing 'a' from 17)::uuid
join shopsure.variants variant on variant.product_id=product.id
join studio_fixture empty on empty.volume=0
join shopsure_auth."user" buyer on buyer.email=empty.email
where volume.volume=1248 and store.pickup_site_id is not null;
insert into shopsure.pilot_orders(id,customer_id,checkout_key,quote_id,quote_expires_at,quote_signature,snapshot,created_at)
select id,customer_id,id,id,0,'synthetic-studio-queue-fixture',
  jsonb_build_object('items',items,'currency','USD','subtotal_minor',base_minor,'shipping_minor',0,'total_minor',base_minor,
    'recipient',jsonb_build_object('method','pickup','recipient','Studio QA fixture','phone','+263 770 000 000'),
    'pickup_site',jsonb_build_object('id',pickup_site_id)),placed
from studio_qa_queue on conflict (id) do nothing;
insert into shopsure.pilot_pickups(id,customer_id,centre_id,method,items)
select id,customer_id,pickup_site_id,'pickup',items from studio_qa_queue on conflict (id) do nothing;
insert into shopsure.pilot_studio_orders(id,retailer_id,items,ready)
select id,retailer_id,items,n%3=0 from studio_qa_queue on conflict (id) do nothing;
select count(*) as synthetic_open_orders from studio_qa_queue;
select f.shop,count(p.id) as private_drafts from studio_fixture f
left join shopsure.products p on p.retailer_id=f.id and not p.active
group by f.shop order by f.shop;
\endif
commit;
