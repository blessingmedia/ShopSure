-- Launch candidate. Apply with the provisioning owner on the approved clean target.
-- The API runtime has no grants on this table.
begin;
select pg_advisory_xact_lock(291437813);
create table shopsure.staff_owner_bootstrap (
  singleton boolean primary key default true check (singleton),
  invitation_id uuid not null unique,
  email text,
  code_digest bytea,
  expires_at timestamptz,
  activated_at timestamptz,
  check (
    (activated_at is null and email is not null and email = lower(email)
      and code_digest is not null and octet_length(code_digest) = 32 and expires_at is not null)
    or (activated_at is not null and email is null and code_digest is null and expires_at is null)
  )
);
revoke all on shopsure.staff_owner_bootstrap from public;
commit;
