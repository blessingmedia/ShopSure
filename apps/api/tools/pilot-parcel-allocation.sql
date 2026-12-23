-- Isolated S1 candidate. Apply after pilot-studio-multi.sql.
-- Checkout may record its own confirmed lines. Packing reads and writes stay private.
begin;

create table shopsure.pilot_fulfilment_lines (
  order_id uuid not null,
  retailer_id uuid not null,
  variant_id uuid not null references shopsure.variants(id),
  ordered_quantity integer not null check (ordered_quantity > 0),
  allocated_quantity integer not null default 0,
  primary key (order_id, retailer_id, variant_id),
  unique (order_id, variant_id),
  foreign key (order_id, retailer_id) references shopsure.pilot_studio_orders(id, retailer_id),
  check (allocated_quantity between 0 and ordered_quantity)
);

create table shopsure.pilot_parcels (
  id uuid primary key,
  order_id uuid not null,
  retailer_id uuid not null,
  parcel_number text not null unique check (parcel_number ~ '^SSP-[0-9A-F]{16}$'),
  unique (id, order_id, retailer_id),
  foreign key (order_id, retailer_id) references shopsure.pilot_studio_orders(id, retailer_id)
);

create table shopsure.pilot_parcel_lines (
  parcel_id uuid not null,
  order_id uuid not null,
  retailer_id uuid not null,
  variant_id uuid not null,
  quantity integer not null check (quantity > 0),
  primary key (parcel_id, variant_id),
  foreign key (parcel_id, order_id, retailer_id) references shopsure.pilot_parcels(id, order_id, retailer_id),
  foreign key (order_id, retailer_id, variant_id)
    references shopsure.pilot_fulfilment_lines(order_id, retailer_id, variant_id)
);
create index pilot_parcel_lines_fulfilment_idx
  on shopsure.pilot_parcel_lines(order_id, retailer_id, variant_id);

alter table shopsure.pilot_fulfilment_lines enable row level security;
alter table shopsure.pilot_fulfilment_lines force row level security;
grant insert (order_id,retailer_id,variant_id,ordered_quantity)
  on shopsure.pilot_fulfilment_lines to shopsure_runtime;
create policy pilot_fulfilment_line_checkout on shopsure.pilot_fulfilment_lines
  for insert to shopsure_runtime with check (
    allocated_quantity = 0 and exists (
      select 1 from shopsure.pilot_pickups p
      cross join lateral jsonb_array_elements(p.items) as line(item)
      join shopsure.variants v on v.id=(line.item->>'variant_id')::uuid
      join shopsure.products product on product.id=v.product_id
      where p.id=pilot_fulfilment_lines.order_id and p.status='pilot_confirmed'
        and p.customer_id=nullif(current_setting('shopsure.customer_id', true), '')
        and v.id=pilot_fulfilment_lines.variant_id
        and product.retailer_id=pilot_fulfilment_lines.retailer_id
        and (line.item->>'quantity')::integer=pilot_fulfilment_lines.ordered_quantity
    )
  );

create function shopsure.record_pilot_fulfilment_lines() returns trigger
language plpgsql security invoker set search_path = pg_catalog as $$
begin
  insert into shopsure.pilot_fulfilment_lines(order_id,retailer_id,variant_id,ordered_quantity)
  select new.id,new.retailer_id,v.id,(line.item->>'quantity')::integer
  from shopsure.pilot_pickups p
  cross join lateral jsonb_array_elements(p.items) as line(item)
  join shopsure.variants v on v.id=(line.item->>'variant_id')::uuid
  join shopsure.products product on product.id=v.product_id
  where p.id=new.id and product.retailer_id=new.retailer_id;
  if not found then
    raise exception using errcode='23514', constraint='pilot_fulfilment_lines_required',
      message='Confirmed fulfilment requires order lines';
  end if;
  return null;
end;
$$;

create trigger record_pilot_fulfilment_lines after insert on shopsure.pilot_studio_orders
  for each row execute function shopsure.record_pilot_fulfilment_lines();

create function shopsure.account_pilot_parcel_quantity() returns trigger
language plpgsql security invoker set search_path = pg_catalog as $$
declare
  line shopsure.pilot_parcel_lines%rowtype;
  delta integer;
begin
  if tg_op = 'UPDATE' then
    raise exception using errcode = '23514', constraint = 'pilot_parcel_line_immutable',
      message = 'Replace the allocation within the packing transaction';
  elsif tg_op = 'DELETE' then
    line := old;
    delta := -old.quantity;
  else
    line := new;
    delta := new.quantity;
  end if;

  -- The row update serializes concurrent allocations. It only accounts for
  -- rows actually inserted or deleted, so a conflict ignored by INSERT is safe.
  update shopsure.pilot_fulfilment_lines
  set allocated_quantity = allocated_quantity + delta
  where order_id = line.order_id and retailer_id = line.retailer_id and variant_id = line.variant_id
    and allocated_quantity + delta between 0 and ordered_quantity;
  if not found then
    raise exception using errcode = '23514', constraint = 'pilot_parcel_quantity_available',
      message = 'Parcel quantity exceeds the available fulfilment quantity';
  end if;
  return null;
end;
$$;

create trigger account_pilot_parcel_quantity after insert or update or delete
  on shopsure.pilot_parcel_lines for each row execute function shopsure.account_pilot_parcel_quantity();

commit;
