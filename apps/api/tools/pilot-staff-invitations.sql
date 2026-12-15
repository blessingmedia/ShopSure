-- Isolated no-money candidate. Apply after pilot-fulfilment.sql.
begin;

create table shopsure.staff_invitations (
  email text primary key check (email = lower(email)),
  id uuid not null unique,
  code_digest bytea not null check (octet_length(code_digest) = 32),
  role text not null check (role in ('admin','deliverer','pickup_operator')),
  pickup_site_id uuid references shopsure.pickup_sites(id),
  issued_by text not null references shopsure_auth."user"(id),
  expires_at timestamptz not null,
  check ((role = 'pickup_operator') = (pickup_site_id is not null))
);

grant select, insert, delete on shopsure.staff_invitations to shopsure_runtime;
grant update (id, code_digest, role, pickup_site_id, issued_by, expires_at)
  on shopsure.staff_invitations to shopsure_runtime;

commit;
