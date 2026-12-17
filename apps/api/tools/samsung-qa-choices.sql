-- Isolated Samsung QA fixtures only. Invoke in a dedicated connection.
-- Set shopsure.fixture_target to the exact QA host in that session after verifying
-- the database. Run only after the catalogue and product details extensions.
begin;
set local lock_timeout = '3s';
do $$
begin
  if current_setting('shopsure.fixture_target', true) is distinct from
      'shopsure-shopsure-qa-api.54llhf.easypanel.host'
      or current_database() = 'shopsure_db' then
    raise exception 'Verify isolated Samsung QA database before loading fixtures';
  end if;
end $$;

create temporary table qa_choices (
  product_id uuid primary key, expected_name text unique, colours text[],
  description text
) on commit drop;
insert into qa_choices values
  ('d5300000-0000-4000-8000-000000000001', 'QA sample | Ivory button-front shirt',
   array['Ivory', 'Navy', 'Sage', 'Black', 'White', 'Burgundy', 'Dusty rose', 'Sky blue'], 'A button-front shirt to wear tucked in or loose over a vest.'),
  ('d5300000-0000-4000-8000-000000000002', 'QA sample | Black cotton hoodie',
   array['Black', 'Grey', 'Navy'], 'A cotton hoodie for layering over a T-shirt on cooler days.'),
  ('d5300000-0000-4000-8000-000000000003', 'QA sample | Slate polo and trouser set',
   array['Slate', 'Olive', 'Navy'], 'A matching polo and trousers. Wear the two pieces together or style them separately.'),
  ('d5300000-0000-4000-8000-000000000004', 'QA sample | Royal blue check blazer',
   array['Royal blue', 'Navy', 'Charcoal'], 'A checked blazer that pairs with plain trousers or dark jeans.'),
  ('d5300000-0000-4000-8000-000000000005', 'QA sample | Emerald wrap dress',
   array['Emerald', 'Burgundy', 'Navy'], 'A wrap-style dress to pair with flats or heels.'),
  ('d5300000-0000-4000-8000-000000000006', 'QA sample | Black top-handle handbag',
   array['Black', 'Tan', 'Cream'], 'A handbag with a top handle for carrying by hand.'),
  ('d5300000-0000-4000-8000-000000000007', 'QA sample | Onyx crossbody bag',
   array['Onyx', 'Tan', 'Olive'], 'A crossbody bag for keeping everyday essentials close and your hands free.'),
  ('d5300000-0000-4000-8000-000000000008', 'QA sample | Everyday pendant necklace',
   array['Gold tone', 'Silver tone', 'Rose gold tone'], 'A pendant necklace to wear alone or layer with a shorter chain.'),
  ('d5300000-0000-4000-8000-000000000009', 'QA sample | Ochre weekend set',
   array['Ochre', 'Sage', 'Sand'], 'A coordinated weekend outfit with pieces you can also wear separately.'),
  ('d5300000-0000-4000-8000-000000000010', 'QA sample | Grey cotton hoodie',
   array['Grey', 'Olive', 'Burgundy'], 'A cotton hoodie for casual outfits and cool evenings.'),
  ('d5300000-0000-4000-8000-000000000011', 'QA sample | Ivory pleated dress',
   array['Ivory', 'Blush', 'Navy'], 'A pleated dress to style with a simple bag and understated jewellery.'),
  ('d5300000-0000-4000-8000-000000000012', 'QA sample | Sky blue wrap suit',
   array['Sky blue', 'Cream', 'Black'], 'A coordinated suit with a wrap silhouette. Pair it with a plain top.'),
  ('d5300000-0000-4000-8000-000000000013', 'QA sample | Black penny loafers',
   array['Black', 'Tan', 'Burgundy'], 'Slip-on penny loafers to wear with tailored trousers or denim.'),
  ('d5300000-0000-4000-8000-000000000014', 'QA sample | Classic frame sunglasses',
   array['Black', 'Brown', 'Tortoiseshell'], 'Classic-frame sunglasses to finish an everyday outfit.');

do $$
declare
  item record;
  option_row record;
  shade text;
begin
  for item in select * from qa_choices order by product_id loop
    perform 1 from shopsure.products
      where id=item.product_id and name=item.expected_name and active
        and not pilot_catalogue for update;
    if not found then raise exception 'Unexpected QA product %', item.product_id; end if;
    perform 1 from shopsure.variants where product_id=item.product_id for update;
    if not found then raise exception 'Missing variant for %', item.product_id; end if;
    if exists (select 1 from shopsure.variants where product_id=item.product_id
               and colour is not null and not (colour=any(item.colours))) then
      raise exception 'Unexpected edited colours for %', item.product_id;
    end if;
    update shopsure.products set pilot_description=item.description,
      pilot_details_revision=gen_random_uuid()
      where id=item.product_id and pilot_description is null;
    -- Preserve the original variant IDs, bag references and stock.
    update shopsure.variants set colour=item.colours[1]
      where product_id=item.product_id and colour is null;
    for option_row in select distinct size from shopsure.variants
      where product_id=item.product_id loop
      foreach shade in array item.colours loop
        insert into shopsure.variants(id,product_id,size,colour,stock)
          values(gen_random_uuid(),item.product_id,option_row.size,shade,5)
          on conflict do nothing;
      end loop;
    end loop;
    if exists (select 1 from shopsure.variants where product_id=item.product_id
      group by size having count(distinct colour) <> cardinality(item.colours)) then
      raise exception 'Incomplete QA choices for %', item.product_id;
    end if;
  end loop;
end $$;
commit;
