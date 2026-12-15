create table shopsure.exchange_rate_versions (
  id uuid primary key,
  effective_rate numeric(15,8) not null check (effective_rate between 0.00000001 and 9999999),
  mode text not null check (mode in ('automatic', 'manual')),
  rbz_mid numeric(10,4) check (rbz_mid between 0.1 and 100000),
  publication_date date,
  source_url text,
  premium_percent numeric(5,2) not null check (premium_percent between 0 and 500),
  override_reason text,
  actor_id text,
  effective_at timestamptz not null default clock_timestamp()
);
create index exchange_rate_versions_recent on shopsure.exchange_rate_versions (effective_at desc, id desc);

create table shopsure.exchange_rate_settings (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 0,
  mode text not null default 'automatic' check (mode in ('automatic', 'manual')),
  premium_percent numeric(5,2) not null default 51.63 check (premium_percent between 0 and 500),
  manual_rate numeric(15,8) check (manual_rate between 0.00000001 and 9999999),
  override_reason text check (length(override_reason) between 1 and 500),
  actor_id text,
  active_version uuid references shopsure.exchange_rate_versions(id),
  rbz_mid numeric(10,4) check (rbz_mid between 0.1 and 100000),
  publication_date date,
  source_url text,
  freshness_days integer not null default 1 check (freshness_days between 0 and 5),
  anomaly_percent numeric(5,2) not null default 20 check (anomaly_percent between 0.01 and 100),
  pending_mid numeric(10,4) check (pending_mid between 0.1 and 100000),
  pending_date date,
  last_attempt_at timestamptz,
  attempt_id uuid,
  last_success_at timestamptz,
  sync_status text not null default 'never' check (sync_status in ('never','fetching','ok','error','review')),
  sync_error text,
  check (mode <> 'manual' or (manual_rate is not null and override_reason is not null)),
  check ((rbz_mid is null) = (publication_date is null) and (rbz_mid is null) = (source_url is null)),
  check ((pending_mid is null) = (pending_date is null))
);
insert into shopsure.exchange_rate_settings default values;

create table shopsure.pilot_zwg_quotes (
  id uuid primary key,
  customer_id text not null references shopsure_auth."user"(id),
  rate_version uuid not null references shopsure.exchange_rate_versions(id),
  expires_at bigint not null,
  snapshot jsonb not null
);
create index pilot_zwg_quotes_customer_expiry on shopsure.pilot_zwg_quotes (customer_id, expires_at);
alter table shopsure.pilot_zwg_quotes enable row level security;
alter table shopsure.pilot_zwg_quotes force row level security;
