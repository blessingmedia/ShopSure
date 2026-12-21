-- Apply through the approved finance deployment. Existing orders are not backfilled.
begin;
alter table shopsure.retailers
  add column commission_override_bps integer check (commission_override_bps between 0 and 10000),
  add column commission_revision uuid not null default gen_random_uuid();
grant update (commission_override_bps, commission_revision) on shopsure.retailers to shopsure_runtime;

alter table shopsure.orders
  add column commission_bps integer check (commission_bps between 0 and 10000),
  add column commission_minor bigint check (commission_minor >= 0);

create function shopsure.snapshot_order_commission()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  select coalesce(commission_override_bps, 1500) into strict new.commission_bps
    from shopsure.retailers where id=new.retailer_id for share;
  return new;
end;
$$;
create trigger snapshot_order_commission before insert on shopsure.orders
  for each row when (new.status='awaiting_payment')
  execute function shopsure.snapshot_order_commission();

create function shopsure.recognize_order_commission()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  select round(sum(quantity::numeric * unit_minor) * new.commission_bps / 10000)
    into new.commission_minor
    from shopsure.order_items where order_id=new.id;
  if new.commission_minor is null then
    raise exception 'Order items are required to recognize commission';
  end if;
  return new;
end;
$$;
create trigger recognize_order_commission before update of status on shopsure.orders
  for each row when (old.status='awaiting_payment' and new.status='paid'
    and old.commission_bps is not null and old.commission_minor is null)
  execute function shopsure.recognize_order_commission();
create index orders_retailer_commission_page_idx on shopsure.orders(retailer_id,created_at desc,id desc)
  where commission_minor is not null and status in ('paid','packed','ready_for_pickup','released');
commit;
