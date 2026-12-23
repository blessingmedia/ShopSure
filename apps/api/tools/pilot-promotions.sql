-- Apply after pilot-product-review.sql and pilot-trends.sql on isolated QA only.
-- Rollback: stop writes, preserve and end active promotions before reverting the API.
-- Leave the nullable column and trigger in place for a compatible forward retry.
begin;
set local lock_timeout = '3s';
alter table shopsure.products add column pilot_discount_percent smallint
  check (pilot_discount_percent between 1 and 90),
  add constraint pilot_valid_discount check (pilot_discount_percent is null or (
    pilot_catalogue and active and not pilot_blocked and pilot_review_state='published'
    and ((base_minor+markup_minor)*(100-pilot_discount_percent)+50)/100
      between 1 and base_minor+markup_minor-1
  ));
create function shopsure.guard_pilot_discount() returns trigger language plpgsql
set search_path=pg_catalog as $$
begin
  if not new.active then
    new.pilot_discount_percent := null;
  elsif new.pilot_discount_percent is distinct from old.pilot_discount_percent
    and new.retailer_id::text is distinct from current_setting('shopsure.studio_retailer_id',true) then
    raise exception 'retailer scope required' using errcode='42501';
  end if;
  return new;
end;
$$;
create trigger pilot_discount_scope before update on shopsure.products
  for each row execute function shopsure.guard_pilot_discount();
grant update(pilot_discount_percent) on shopsure.products to shopsure_runtime;
commit;
