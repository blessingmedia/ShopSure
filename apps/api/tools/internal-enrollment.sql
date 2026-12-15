begin;

create table shopsure.customer_enrollments (
  email text primary key check (email = lower(email)),
  id uuid not null unique,
  code_digest bytea not null check (octet_length(code_digest) = 32),
  purpose text not null check (purpose in ('registration', 'recovery')),
  expires_at timestamptz not null
);

grant select, insert, delete on shopsure.customer_enrollments to shopsure_runtime;
grant update (id, code_digest, purpose, expires_at) on shopsure.customer_enrollments to shopsure_runtime;

commit;
