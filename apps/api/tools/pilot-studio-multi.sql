-- Run after pilot-studio-order-history.sql. Reapply that scoped view first on upgrades.
begin;
alter table shopsure.pilot_studio_orders drop constraint pilot_studio_orders_pkey,
  add primary key(id,retailer_id);
drop policy pilot_studio_customer_create on shopsure.pilot_studio_orders;
create policy pilot_studio_customer_create on shopsure.pilot_studio_orders for insert to shopsure_runtime
  with check (not ready and not closed and exists (
    select 1 from shopsure.pilot_pickups p where p.id=pilot_studio_orders.id
      and p.customer_id=nullif(current_setting('shopsure.customer_id',true),'')
      and p.status='pilot_confirmed'
      and pilot_studio_orders.items=(
        select jsonb_agg(jsonb_build_object('name',item->'name','size',item->'size','quantity',item->'quantity')
          || case when item ? 'colour' then jsonb_build_object('colour',item->'colour') else '{}'::jsonb end
          order by pos)
        from jsonb_array_elements(p.items) with ordinality as lines(item,pos)
        join shopsure.variants v on v.id=(item->>'variant_id')::uuid
        join shopsure.products product on product.id=v.product_id
        where product.retailer_id=pilot_studio_orders.retailer_id
      )
  ));
commit;
