-- Isolated S1 candidate. Apply after pilot-studio-multi.sql.
-- Runtime policies and grants belong with the connected packing transaction.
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
