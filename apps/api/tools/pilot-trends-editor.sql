-- Apply after pilot-trends.sql and the retailer Studio migrations.
begin;

alter table shopsure.trends_outfits
  add column retailer_id uuid references shopsure.retailers(id) on delete restrict,
  add column if not exists revision uuid not null default gen_random_uuid(),
  add column updated_at timestamptz not null default statement_timestamp(),
  add column archived_at timestamptz,
  alter column image drop not null,
  alter column width drop not null,
  alter column height drop not null,
  add constraint trends_outfit_photo_complete check (
    num_nonnulls(image,width,height) in (0,3) and (not published or image is not null)
  ),
  add constraint trends_outfit_archive_hidden check (archived_at is null or not published);

create index trends_outfits_retailer_list on shopsure.trends_outfits(retailer_id,id desc)
  where not fixture_only;

create function shopsure.trends_editor_can_manage(owner_id uuid, fixture boolean)
  returns boolean language sql stable set search_path=pg_catalog as $$
  select not fixture and (
    coalesce(owner_id::text = nullif(current_setting('shopsure.studio_retailer_id',true),''),false)
    or exists (
      select 1 from shopsure.memberships m
      where m.user_id=nullif(current_setting('shopsure.trends_editor_staff_id',true),'')
        and m.role in ('admin','superadmin')
    )
  )
$$;
revoke all on function shopsure.trends_editor_can_manage(uuid,boolean) from public;
grant execute on function shopsure.trends_editor_can_manage(uuid,boolean) to shopsure_runtime;

alter table shopsure.trends_outfits enable row level security;
alter table shopsure.trends_outfits force row level security;
create policy trends_outfit_public_read on shopsure.trends_outfits
  for select to shopsure_runtime using (
    published and (
      retailer_id is null or exists(
        select 1 from shopsure.retailers r where r.id=trends_outfits.retailer_id and not r.pilot_suspended
      )
    )
  );
create policy trends_outfit_editor on shopsure.trends_outfits
  to shopsure_runtime
  using (shopsure.trends_editor_can_manage(retailer_id,fixture_only))
  with check (shopsure.trends_editor_can_manage(retailer_id,fixture_only));

alter table shopsure.trends_outfit_items enable row level security;
alter table shopsure.trends_outfit_items force row level security;
create policy trends_outfit_item_read on shopsure.trends_outfit_items
  for select to shopsure_runtime using (
    exists(select 1 from shopsure.trends_outfits o where o.id=outfit_id)
  );
create policy trends_outfit_item_editor on shopsure.trends_outfit_items
  to shopsure_runtime using (
    exists(
      select 1 from shopsure.trends_outfits o where o.id=outfit_id and not o.published
      and o.archived_at is null and shopsure.trends_editor_can_manage(o.retailer_id,o.fixture_only)
    )
  ) with check (
    exists(
      select 1 from shopsure.trends_outfits o where o.id=outfit_id and not o.published
      and o.archived_at is null and shopsure.trends_editor_can_manage(o.retailer_id,o.fixture_only)
    )
  );

grant insert(id,title,retailer_id) on shopsure.trends_outfits to shopsure_runtime;
grant update(title,revision,image,width,height,published,archived_at,updated_at)
  on shopsure.trends_outfits to shopsure_runtime;
grant insert,delete on shopsure.trends_outfit_items to shopsure_runtime;

commit;
