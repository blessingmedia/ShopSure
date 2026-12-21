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
select f.shop,count(p.id) as private_drafts from studio_fixture f
left join shopsure.products p on p.retailer_id=f.id and not p.active
group by f.shop order by f.shop;
\endif
commit;
