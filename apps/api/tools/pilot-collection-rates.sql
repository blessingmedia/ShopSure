-- Apply after pilot-fulfilment.sql to the isolated QA database.
begin;

create table shopsure.pilot_collection_tariff (
  singleton boolean primary key default true check (singleton),
  revision uuid not null default gen_random_uuid(),
  per_km_milli_minor integer check (per_km_milli_minor between 0 and 1000000),
  base_minor integer not null default 0 check (base_minor between 0 and 1000000),
  minimum_minor integer not null default 0 check (minimum_minor between 0 and 1000000)
);
insert into shopsure.pilot_collection_tariff default values;

create table shopsure.pilot_collection_destinations (
  centre_id uuid primary key references shopsure.pickup_sites(id),
  city text not null check (length(city) between 1 and 80 and city = trim(city)),
  fixed_minor integer check (fixed_minor between 0 and 1000000)
);
create index pilot_collection_destinations_city_idx
  on shopsure.pilot_collection_destinations(lower(city), centre_id);

-- Distances are verified operational route lengths, not straight-line estimates.
create table shopsure.pilot_collection_routes (
  origin_id uuid not null references shopsure.pickup_sites(id),
  destination_id uuid not null references shopsure.pickup_sites(id),
  distance_m integer not null check (distance_m between 1 and 5000000),
  primary key (destination_id, origin_id),
  check (origin_id <> destination_id)
);

grant select on shopsure.pilot_collection_tariff to shopsure_runtime;
grant update (revision, per_km_milli_minor, base_minor, minimum_minor)
  on shopsure.pilot_collection_tariff to shopsure_runtime;
grant select, insert, delete on shopsure.pilot_collection_destinations,
  shopsure.pilot_collection_routes to shopsure_runtime;
grant update (city, fixed_minor) on shopsure.pilot_collection_destinations to shopsure_runtime;
grant update (distance_m) on shopsure.pilot_collection_routes to shopsure_runtime;
commit;
