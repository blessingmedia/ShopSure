-- The migration ledger and the exchange-rate settings singleton are the only
-- expected records in an unseeded baseline. No user or business state is copied.
do $assert_clean$
declare
  relation record;
  populated boolean;
begin
  for relation in
    select schemaname, tablename
    from pg_tables
    where schemaname in ('shopsure', 'shopsure_auth')
      and (schemaname, tablename) <> ('shopsure', 'exchange_rate_settings')
  loop
    execute format('select exists (select 1 from %I.%I)', relation.schemaname, relation.tablename)
      into populated;
    if populated then
      raise exception 'Unexpected records in %.%', relation.schemaname, relation.tablename;
    end if;
  end loop;

  if (select count(*) from shopsure.exchange_rate_settings) <> 1 or not exists (
    select 1 from shopsure.exchange_rate_settings
    where singleton and revision = 0 and mode = 'automatic' and sync_status = 'never'
      and active_version is null and manual_rate is null and actor_id is null
      and rbz_mid is null and pending_mid is null and last_attempt_at is null
  ) then
    raise exception 'Expected only the unconfigured exchange-rate settings singleton';
  end if;
end;
$assert_clean$;
