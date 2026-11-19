-- READ-ONLY. Run on a classified endpoint with a dedicated metadata credential.
-- Keep internal role/DB names in a restricted evidence location.
\set ON_ERROR_STOP on
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SET LOCAL lock_timeout = '1s';
SELECT current_database(), current_user, current_setting('server_version_num'),
       pg_database_size(current_database());
SELECT n.nspname, c.relname, c.reltuples, pg_total_relation_size(c.oid),
       c.relrowsecurity, c.relforcerowsecurity, pg_get_userbyid(c.relowner) AS owner
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('shopsure','shopsure_auth','shopsure_migrations') AND c.relkind IN ('r','p')
ORDER BY 1,2;
SELECT n.nspname, c.relname, a.attname, format_type(a.atttypid,a.atttypmod),
       a.attnotnull, a.atthasdef, a.attidentity, a.attgenerated
FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('shopsure','shopsure_auth','shopsure_migrations')
  AND c.relkind IN ('r','p') AND a.attnum>0 AND NOT a.attisdropped
ORDER BY n.nspname,c.relname,a.attnum;
SELECT conrelid::regclass, conname, convalidated, pg_get_constraintdef(oid)
FROM pg_constraint WHERE connamespace IN
  (SELECT oid FROM pg_namespace WHERE nspname IN ('shopsure','shopsure_auth','shopsure_migrations'))
ORDER BY 1,2;
SELECT i.indrelid::regclass, pg_get_indexdef(i.indexrelid), i.indisvalid, i.indisready
FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('shopsure','shopsure_auth','shopsure_migrations') ORDER BY 1,2;
SELECT n.nspname, c.relname, t.tgname, t.tgenabled
FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE NOT t.tgisinternal AND n.nspname IN ('shopsure','shopsure_auth','shopsure_migrations');
SELECT schemaname,tablename,policyname,roles,cmd FROM pg_policies
WHERE schemaname IN ('shopsure','shopsure_auth','shopsure_migrations');
SELECT n.nspname, c.relname, c.relacl, n.nspacl
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('shopsure','shopsure_auth','shopsure_migrations') AND c.relkind IN ('r','p');
SELECT extname,extversion FROM pg_extension ORDER BY 1;
SELECT schemaname,relname,seq_scan,idx_scan,n_live_tup,n_dead_tup,last_autovacuum
FROM pg_stat_user_tables WHERE schemaname IN ('shopsure','shopsure_auth','shopsure_migrations')
ORDER BY 1,2;
SELECT name, setting, unit FROM pg_settings WHERE name IN
 ('max_connections','work_mem','wal_level','archive_mode','max_wal_size','max_slot_wal_keep_size');
SELECT coalesce(has_table_privilege(to_regclass('shopsure_migrations.applied'),'SELECT'),false)
  AS can_read_ledger \gset
\if :can_read_ledger
SELECT name,checksum,applied_at FROM shopsure_migrations.applied ORDER BY name;
\endif
COMMIT;
