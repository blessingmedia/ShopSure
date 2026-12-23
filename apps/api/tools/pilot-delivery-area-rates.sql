-- Apply after pilot-distance-rates.sql. Older APIs continue to read town rates.
begin;
create table shopsure.pilot_delivery_area_rates (
  like shopsure.pilot_delivery_rates including defaults including constraints,
  area_key text not null
    check (length(area_key) between 1 and 80 and area_key = lower(trim(area_key))),
  check (distance_m is not null),
  primary key (pickup_site_id, town_key, area_key),
  foreign key (pickup_site_id) references shopsure.pickup_sites(id)
);
grant select on shopsure.pilot_delivery_area_rates to shopsure_runtime;
commit;
