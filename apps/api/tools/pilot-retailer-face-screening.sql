-- Apply after pilot-retailer.sql before enabling PILOT_RETAILER_SELFIE_REQUIRED.
begin;

alter table shopsure.retailer_applications
  add column if not exists verification_selfie bytea
  check (octet_length(verification_selfie) between 1 and 5242880);

grant update (verification_selfie) on shopsure.retailer_applications to shopsure_runtime;

create or replace function shopsure.clear_reviewed_retailer_selfie()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if new.status in ('approved','rejected','suspended') then
    new.verification_selfie = null;
  end if;
  return new;
end;
$$;

drop trigger if exists clear_reviewed_retailer_selfie on shopsure.retailer_applications;
create trigger clear_reviewed_retailer_selfie
  before update of status on shopsure.retailer_applications
  for each row execute function shopsure.clear_reviewed_retailer_selfie();

commit;
