-- QA-only: psql -X -v origin_centre_id=UUID -f seed-qa-collection-rates.sql
-- These are synthetic collection points and simulated, rounded distances.
\set ON_ERROR_STOP on
begin;
select set_config('shopsure.qa_collection_origin', :'origin_centre_id', true);
do $$
begin
  if current_database() <> 'shopsure_qa' then
    raise exception 'Collection fixture only runs on shopsure_qa';
  end if;
  if not exists (
    select 1 from shopsure.pickup_sites
      where id=current_setting('shopsure.qa_collection_origin')::uuid
        and name ilike 'QA%collection%' and pilot_open
  ) then
    raise exception 'Expected an explicitly selected open QA sample collection hub';
  end if;
  if exists (
    select 1 from shopsure.pickup_sites
      where id in ('afdbdb60-023e-4e6e-8a40-72a75693e001','afdbdb60-023e-4e6e-8a40-72a75693e002')
        and (id,name) not in (
          ('afdbdb60-023e-4e6e-8a40-72a75693e001'::uuid,'QA Norton collection'),
          ('afdbdb60-023e-4e6e-8a40-72a75693e002'::uuid,'QA Gweru collection')
        )
  ) then
    raise exception 'One of the scoped fixture IDs is already in use';
  end if;
end $$;

insert into shopsure.pickup_sites (id,name) values
  ('afdbdb60-023e-4e6e-8a40-72a75693e001','QA Norton collection'),
  ('afdbdb60-023e-4e6e-8a40-72a75693e002','QA Gweru collection')
on conflict(id) do nothing;

insert into shopsure.pilot_collection_destinations (centre_id,city,fixed_minor) values
  (current_setting('shopsure.qa_collection_origin')::uuid,'Harare',0),
  ('afdbdb60-023e-4e6e-8a40-72a75693e001','Norton',null),
  ('afdbdb60-023e-4e6e-8a40-72a75693e002','Gweru',null)
on conflict (centre_id) do nothing;

insert into shopsure.pilot_collection_routes (origin_id,destination_id,distance_m) values
  (current_setting('shopsure.qa_collection_origin')::uuid,'afdbdb60-023e-4e6e-8a40-72a75693e001',40000),
  (current_setting('shopsure.qa_collection_origin')::uuid,'afdbdb60-023e-4e6e-8a40-72a75693e002',275000)
on conflict (destination_id,origin_id) do nothing;

-- Start the simulation at 2 US cents/km only if Ops has yet to set a tariff.
update shopsure.pilot_collection_tariff
  set per_km_milli_minor=2000, revision=gen_random_uuid()
  where singleton and per_km_milli_minor is null;
commit;
