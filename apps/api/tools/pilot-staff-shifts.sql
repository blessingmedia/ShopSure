-- Apply in the isolated rehearsal after pilot-fulfilment.sql.
begin;
create table shopsure.staff_shifts (
  user_id text primary key references shopsure.memberships(user_id) on delete cascade,
  on_shift boolean not null,
  revision uuid not null,
  changed_at timestamptz not null default clock_timestamp()
);
grant select, insert, update (on_shift,revision,changed_at)
  on shopsure.staff_shifts to shopsure_runtime;

-- A transfer or role change must never carry duty across scopes.
create function shopsure.reset_staff_shift() returns trigger language plpgsql as $$
begin
  update shopsure.staff_shifts set on_shift=false, revision=gen_random_uuid(),
    changed_at=clock_timestamp() where user_id=new.user_id;
  return new;
end;
$$;
create trigger reset_staff_shift after update of role,pickup_site_id on shopsure.memberships
  for each row when (old.role is distinct from new.role or old.pickup_site_id is distinct from new.pickup_site_id)
  execute function shopsure.reset_staff_shift();
commit;
