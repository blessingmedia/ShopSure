-- Apply after pilot-studio-fulfilment.sql in isolated QA.
begin;
-- Keep recipient, contact, delivery address, payment credentials and customer IDs
-- out of Studio. The owner view reads only this allowlist. The app sets the
-- retailer scope inside the same role-checked transaction for every read.
create view shopsure.retailer_studio_order_history with (security_barrier = true) as
select s.id,s.retailer_id,s.ready,s.closed,o.created_at,p.status,p.method,
  coalesce((o.snapshot->'canonical_usd'->>'subtotal_minor')::integer,
    (o.snapshot->>'subtotal_minor')::integer) as subtotal_minor,
  (select jsonb_agg(jsonb_build_object(
      'name', line.item->>'name','size',line.item->>'size','colour',line.item->>'colour',
      'quantity', (line.item->>'quantity')::integer,
      'product_id', product.id,
      'photo_key', (select photo.key from shopsure.pilot_product_photos photo
                    where photo.product_id=product.id order by photo.position limit 1))
    order by line.position)
   from jsonb_array_elements(p.items) with ordinality line(item,position)
   left join shopsure.variants v on v.id=(line.item->>'variant_id')::uuid
   left join shopsure.products product on product.id=v.product_id and product.retailer_id=s.retailer_id
  ) as items
from shopsure.pilot_studio_orders s
join shopsure.pilot_pickups p on p.id=s.id
join shopsure.pilot_orders o on o.id=s.id
where s.retailer_id=nullif(current_setting('shopsure.studio_retailer_id',true),'')::uuid;
revoke all on shopsure.retailer_studio_order_history from public;
grant select on shopsure.retailer_studio_order_history to shopsure_runtime;
commit;
