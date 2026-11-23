begin;

do $$
begin
  if current_database() not in ('shopsure_db', 'shopsure_catalogue_seed_test', 'shopsure_demo_orders_test')
     or pg_is_in_recovery() then
    raise exception 'Unexpected database for the ShopSure catalogue seed';
  end if;
end
$$;

select pg_advisory_xact_lock(291437816);

insert into shopsure.pickup_sites (id,name) values
  ('d3100000-0000-4000-8000-000000000001','Sample | Avondale Collection, Harare'),
  ('d3100000-0000-4000-8000-000000000002','Sample | Belmont Collection, Bulawayo')
on conflict (id) do nothing;

insert into shopsure.retailers (id,display_name,pickup_site_id) values
  ('d3200000-0000-4000-8000-000000000001','Sample | Jacaranda Streetwear','d3100000-0000-4000-8000-000000000001'),
  ('d3200000-0000-4000-8000-000000000002','Sample | Mbare Atelier','d3100000-0000-4000-8000-000000000001'),
  ('d3200000-0000-4000-8000-000000000003','Sample | Matobo Threads','d3100000-0000-4000-8000-000000000002')
on conflict (id) do nothing;

with items (number,shop,name,base_minor) as (values
  (1,1,'White combed-cotton tee',850),
  (2,1,'Onyx heavyweight crewneck',2200),
  (3,1,'Stone tapered cargo trousers',2650),
  (4,1,'Indigo denim overshirt',2950),
  (5,1,'Forest cotton hoodie',2450),
  (6,1,'Sand linen-blend shorts',1650),
  (7,1,'Charcoal rib-knit polo',1700),
  (8,1,'Olive canvas utility jacket',3700),
  (9,2,'Marigold wrap dress',2850),
  (10,2,'Rust pleated midi skirt',2350),
  (11,2,'Ink cotton-poplin blouse',1900),
  (12,2,'Lilac straight-leg trousers',2400),
  (13,2,'Cream rib-knit cardigan',2100),
  (14,2,'Cobalt printed midi dress',3200),
  (15,2,'Ecru tailored waistcoat',2550),
  (16,2,'Terracotta wide-leg jumpsuit',3850),
  (17,3,'Midnight merino-blend pullover',3100),
  (18,3,'Ochre woven overshirt',2650),
  (19,3,'Cloud waffle-knit henley',1450),
  (20,3,'Indigo straight-leg jeans',2700),
  (21,3,'Sage twill chore jacket',3450),
  (22,3,'Chocolate corduroy midi skirt',2250),
  (23,3,'Plum brushed cotton shirt',1950),
  (24,3,'Pebble drawstring trousers',2300)
), added as (
  insert into shopsure.products (id,retailer_id,name,requires_size,active,base_minor,markup_minor)
  select ('d3300000-0000-4000-8000-' || lpad(number::text,12,'0'))::uuid,
         ('d3200000-0000-4000-8000-' || lpad(shop::text,12,'0'))::uuid,
         'Sample | ' || name,true,false,base_minor,250
  from items on conflict (id) do nothing returning id
)
insert into shopsure.audit (actor_id,action,subject_id)
select null,'sample_catalogue_seeded',min(id::text) from added having count(*) > 0;

insert into shopsure.variants (id,product_id,size,stock)
select ('d3400000-0000-4000-8000-' || lpad((number*10+position)::text,12,'0'))::uuid,
       p.id,size,case when (number+position)%11=0 then 0 else 4+(number*position)%17 end
from generate_series(1,24) as item(number)
cross join (values (1,'S'),(2,'M'),(3,'L')) as sizes(position,size)
join shopsure.products p on p.id=('d3300000-0000-4000-8000-' || lpad(number::text,12,'0'))::uuid
where p.name like 'Sample | %'
on conflict do nothing;

commit;
