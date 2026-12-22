-- Apply after pilot checkout, catalogue details, and customer state.
begin;
create table if not exists shopsure.trends_media (
  photo_key uuid primary key references shopsure.pilot_product_photos(key) on delete cascade,
  width integer not null check (width between 1 and 1200),
  height integer not null check (height between 1 and 1200),
  blurhash text not null check (length(blurhash) between 6 and 128)
);
grant select,insert on shopsure.trends_media to shopsure_runtime;
create table if not exists shopsure.trends_product_details (
  product_id uuid primary key references shopsure.products(id) on delete cascade,
  tags text[] not null default '{}',
  width integer check (width between 1 and 10000),
  height integer check (height between 1 and 10000),
  fixture_rank integer unique check (fixture_rank between 1 and 200),
  check ((width is null) = (height is null))
);
create table if not exists shopsure.trends_profiles (
  customer_id text primary key references shopsure_auth."user"(id) on delete cascade,
  interests text[] not null default '{}',
  fixture_enabled boolean not null default false
);
create table if not exists shopsure.trends_feedback (
  customer_id text not null references shopsure_auth."user"(id) on delete cascade,
  product_id uuid not null references shopsure.products(id) on delete cascade,
  preference text not null check (preference in ('more','hide')),
  updated_at timestamptz not null default statement_timestamp(),
  primary key (customer_id, product_id)
);
create index if not exists trends_feedback_newest on shopsure.trends_feedback (customer_id, updated_at desc);
create table if not exists shopsure.trends_outfits (
  id uuid primary key,
  title text not null check (length(title) between 1 and 100),
  image bytea not null check (octet_length(image) between 1 and 2000000),
  width integer not null check (width between 1 and 2000),
  height integer not null check (height between 1 and 2000),
  published boolean not null default false,
  fixture_only boolean not null default false
);
alter table shopsure.trends_outfits add column if not exists revision uuid not null default gen_random_uuid();
create table if not exists shopsure.trends_outfit_items (
  outfit_id uuid not null references shopsure.trends_outfits(id) on delete cascade,
  position integer not null check (position between 1 and 6),
  product_id uuid not null references shopsure.products(id),
  photo_key uuid references shopsure.pilot_product_photos(key) on delete set null,
  x numeric(5,4) not null check (x between 0 and 1),
  y numeric(5,4) not null check (y between 0 and 1),
  primary key (outfit_id, position),
  unique (outfit_id, product_id)
);
create table if not exists shopsure.trends_saved_outfits (
  customer_id text not null references shopsure_auth."user"(id) on delete cascade,
  outfit_id uuid not null references shopsure.trends_outfits(id) on delete cascade,
  saved_at timestamptz not null default statement_timestamp(),
  primary key (customer_id, outfit_id)
);
create table if not exists shopsure.trends_offers (
  product_id uuid primary key references shopsure.products(id) on delete cascade,
  promotional_minor integer not null check (promotional_minor > 0),
  previous_minor integer not null check (previous_minor > promotional_minor),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at)
);
do $$
declare
  relation text;
begin
  foreach relation in array array['trends_profiles','trends_feedback','trends_saved_outfits']
  loop
    execute format('alter table shopsure.%I enable row level security',relation);
    execute format('alter table shopsure.%I force row level security',relation);
    execute format('drop policy if exists trends_own_row on shopsure.%I',relation);
    execute format('create policy trends_own_row on shopsure.%I to shopsure_runtime using (customer_id = nullif(current_setting(%L,true),%L)) with check (customer_id = nullif(current_setting(%L,true),%L))',
      relation,'shopsure.customer_id','','shopsure.customer_id','');
  end loop;
end $$;
grant select on shopsure.trends_product_details, shopsure.trends_outfits, shopsure.trends_outfit_items, shopsure.trends_offers,
  shopsure.trends_profiles, shopsure.trends_feedback, shopsure.trends_saved_outfits to shopsure_runtime;
grant insert (customer_id,interests), update (interests) on shopsure.trends_profiles to shopsure_runtime;
grant insert, delete on shopsure.trends_feedback, shopsure.trends_saved_outfits to shopsure_runtime;
grant update (preference,updated_at) on shopsure.trends_feedback to shopsure_runtime;
commit;
