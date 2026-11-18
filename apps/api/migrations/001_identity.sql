create schema shopsure_auth;

create table shopsure_auth."user" (
  id text primary key, name text not null, email text not null unique,
  "emailVerified" boolean not null, image text,
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now()
);
create table shopsure_auth.session (
  id text primary key, "expiresAt" timestamptz not null, token text not null unique,
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now(),
  "ipAddress" text, "userAgent" text,
  "userId" text not null references shopsure_auth."user"(id) on delete cascade
);
create index session_user_id_idx on shopsure_auth.session("userId");
create table shopsure_auth.account (
  id text primary key, "accountId" text not null, "providerId" text not null,
  "userId" text not null references shopsure_auth."user"(id) on delete cascade,
  "accessToken" text, "refreshToken" text, "idToken" text,
  "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz,
  scope text, password text,
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now()
);
create index account_user_id_idx on shopsure_auth.account("userId");
create unique index account_provider_identity_idx on shopsure_auth.account("providerId","accountId");
create table shopsure_auth.verification (
  id text primary key, identifier text not null, value text not null, "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now()
);
create index verification_identifier_idx on shopsure_auth.verification(identifier);
create table shopsure_auth."rateLimit" (
  id text primary key, key text not null unique, count integer not null, "lastRequest" bigint not null
);
