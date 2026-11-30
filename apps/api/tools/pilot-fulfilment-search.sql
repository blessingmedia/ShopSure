-- Optional index for isolated pilot fulfilment search. Apply after pilot-fulfilment.sql.
create index if not exists pilot_pickups_by_status_id
  on shopsure.pilot_pickups (status, id);
