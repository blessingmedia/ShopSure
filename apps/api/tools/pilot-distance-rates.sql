-- Apply after pilot-checkout.sql. Existing fixed prices remain valid.
-- Store verified route distance in metres and the tariff in thousandths of
-- one USD cent per kilometre (for example, 2900 encodes USD 0.029/km).
begin;
alter table shopsure.pilot_delivery_rates
  add column distance_m integer check (distance_m between 0 and 5000000),
  add column per_km_milli_minor integer check (per_km_milli_minor between 0 and 1000000),
  add column base_minor integer not null default 0 check (base_minor between 0 and 1000000),
  add column minimum_minor integer not null default 0 check (minimum_minor between 0 and 1000000),
  add constraint pilot_delivery_distance_tariff
    check ((distance_m is null) = (per_km_milli_minor is null)),
  add constraint pilot_delivery_distance_fare_bound
    check (base_minor + round(distance_m::numeric * per_km_milli_minor / 1000000) <= 1000000);
commit;
