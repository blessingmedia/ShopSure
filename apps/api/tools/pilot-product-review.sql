-- Apply after pilot-product-details.sql to the isolated Investor V2 database.
begin;

alter table shopsure.products
  add column pilot_review_state text not null default 'draft'
    check (pilot_review_state in ('draft', 'pending_review', 'changes_requested', 'published', 'rejected', 'withdrawn')),
  add column pilot_review_revision uuid,
  add column pilot_review_reason text check (char_length(pilot_review_reason) between 1 and 500);

-- Preserve prior public inventory. A null revision distinguishes it from a staff-approved listing.
update shopsure.products set pilot_review_state='published' where pilot_catalogue and active;

create index pilot_product_pending_review_idx on shopsure.products(id)
  where pilot_catalogue and pilot_review_state='pending_review';

create function shopsure.require_pilot_product_review() returns trigger language plpgsql
set search_path = pg_catalog as $$
begin
  if new.active and (tg_op = 'INSERT' or not old.active) and (
    tg_op = 'INSERT' or old.pilot_review_state <> 'pending_review'
    or new.pilot_review_state <> 'published' or new.pilot_review_revision is null
    or new.pilot_review_revision is distinct from old.pilot_review_revision
  ) then
    raise exception 'pilot catalogue requires approval of the submitted revision' using errcode='23514';
  end if;
  if tg_op='UPDATE' and (old.active or old.pilot_review_state='pending_review') and (
    (new.name,new.base_minor,new.markup_minor,new.requires_size,new.pilot_category,new.pilot_description)
    is distinct from
    (old.name,old.base_minor,old.markup_minor,old.requires_size,old.pilot_category,old.pilot_description)
  ) then
    raise exception 'withdraw the listing before editing reviewed content' using errcode='23514';
  end if;
  return new;
end;
$$;

create trigger pilot_product_review_publish before insert or update on shopsure.products
  for each row when (new.pilot_catalogue) execute function shopsure.require_pilot_product_review();

create or replace function shopsure.require_draft_gallery() returns trigger language plpgsql
set search_path = pg_catalog as $$
declare
  editable boolean;
begin
  select not active and pilot_review_state <> 'pending_review' into editable from shopsure.products
    where id=coalesce(new.product_id,old.product_id) and pilot_catalogue for update;
  if editable is distinct from true then
    raise exception 'pilot gallery can be edited only on drafts' using errcode='23514';
  end if;
  return case when tg_op='DELETE' then old else new end;
end;
$$;

create function shopsure.require_pilot_variant_draft() returns trigger language plpgsql
set search_path = pg_catalog as $$
declare
  listing record;
begin
  select active,pilot_review_state into listing from shopsure.products
    where id=new.product_id and pilot_catalogue for update;
  if found and (listing.active or listing.pilot_review_state='pending_review') then
    raise exception 'withdraw the listing before changing variant options' using errcode='23514';
  end if;
  if found and tg_op='UPDATE' and (new.size,new.colour) is distinct from (old.size,old.colour)
    and exists (select 1 from shopsure.audit where subject_id=new.product_id::text
      and action in ('pilot_product_published','pilot_product_approved')) then
    raise exception 'published variant options are retained for order history' using errcode='23514';
  end if;
  return new;
end;
$$;

create trigger pilot_variant_options_edit before insert or update of size,colour on shopsure.variants
  for each row execute function shopsure.require_pilot_variant_draft();

alter table shopsure.audit
  add column pilot_review_revision uuid,
  add column pilot_review_reason text check (char_length(pilot_review_reason) between 1 and 500);

grant update (pilot_review_state, pilot_review_revision, pilot_review_reason)
  on shopsure.products to shopsure_runtime;
grant update (requires_size) on shopsure.products to shopsure_runtime;
grant update (size, colour) on shopsure.variants to shopsure_runtime;
grant insert (pilot_review_revision, pilot_review_reason) on shopsure.audit to shopsure_runtime;

commit;
