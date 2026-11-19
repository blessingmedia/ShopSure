-- READ ONLY. Run alongside the attached preflight; no application rows queried.
-- Replace the NULL name values with independently verified role names in a private editor.
-- The selected roles, server identity and raw catalog output are restricted evidence.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='10s';
SET LOCAL lock_timeout='1s';
SET LOCAL search_path=pg_catalog;

SELECT current_database() AS db, current_setting('server_version_num') AS version_num,
       current_setting('transaction_read_only') AS read_only, pg_is_in_recovery() AS standby,
       pg_backend_pid() AS backend_pid, current_user AS effective_role, session_user AS login_role,
       inet_server_addr() AS server_addr, inet_server_port() AS server_port,
       pg_database_size(current_database()) AS database_bytes;

SELECT extname,extversion FROM pg_extension ORDER BY 1;
SELECT evtname,evtevent,evtenabled,evttags FROM pg_event_trigger ORDER BY 1;

WITH wanted(label, role_name) AS (
  VALUES ('inspection',current_user::name),('api',NULL::name),
         ('better_auth',NULL::name),('migration_owner',NULL::name),('backup',NULL::name)
)
SELECT w.label,w.role_name,r.oid IS NOT NULL AS role_confirmed,
       r.rolcanlogin,r.rolsuper,r.rolinherit,r.rolcreatedb,r.rolcreaterole,r.rolreplication,r.rolbypassrls,
       has_database_privilege(r.oid,current_database(),'CREATE') AS db_create,
       has_schema_privilege(r.oid,to_regnamespace('shopsure_auth'),'USAGE') AS auth_usage,
       has_column_privilege(r.oid,to_regclass('shopsure_auth."user"'),'id','REFERENCES') AS auth_id_references,
       has_schema_privilege(r.oid,to_regnamespace('ss_next'),'USAGE') AS shadow_usage,
       has_schema_privilege(r.oid,to_regnamespace('ss_next'),'CREATE') AS shadow_create
FROM wanted w LEFT JOIN pg_roles r ON r.rolname=w.role_name ORDER BY w.label;

WITH target(role_name) AS (
  VALUES (current_user::name),(NULL::name) -- add the confirmed API/Auth/backup/migration roles here as well
)
SELECT member.rolname AS requested_role,inherited.rolname AS related_role,
       pg_has_role(member.oid,inherited.oid,'USAGE') AS inherited_now,
       pg_has_role(member.oid,inherited.oid,'SET') AS can_assume
FROM target t JOIN pg_roles member ON member.rolname=t.role_name
CROSS JOIN pg_roles inherited
WHERE member.oid<>inherited.oid AND pg_has_role(member.oid,inherited.oid,'MEMBER')
ORDER BY 1,2;

SELECT pg_get_userbyid(d.defaclrole) AS creator,n.nspname AS scope,d.defaclobjtype,
       CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee,
       a.privilege_type,a.is_grantable
FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace
CROSS JOIN LATERAL aclexplode(d.defaclacl) a
WHERE d.defaclnamespace=0 OR n.nspname IN ('shopsure','shopsure_auth','shopsure_migrations','ss_next')
ORDER BY 1,2,3,4,5;

SELECT n.nspname,count(DISTINCT c.oid) AS tables,count(i.indexrelid) AS indexes,
       count(i.indexrelid) FILTER (WHERE NOT i.indisvalid OR NOT i.indisready) AS invalid_or_not_ready
FROM pg_namespace n JOIN pg_class c ON c.relnamespace=n.oid AND c.relkind IN ('r','p')
LEFT JOIN pg_index i ON i.indrelid=c.oid
WHERE n.nspname IN ('shopsure','shopsure_auth','shopsure_migrations','ss_next')
GROUP BY n.nspname ORDER BY 1;

-- Same-database before/after comparison. Includes generated RI trigger names.
WITH legacy AS (
  SELECT c.oid,n.nspname,c.relname,c.relacl,c.relowner,c.relrowsecurity,c.relforcerowsecurity
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname IN ('shopsure','shopsure_auth','shopsure_migrations') AND c.relkind IN ('r','p')
), metadata AS (
  SELECT jsonb_build_array('table',l.nspname,l.relname,l.relacl,l.relowner,l.relrowsecurity,l.relforcerowsecurity)::text AS item FROM legacy l
  UNION ALL
  SELECT jsonb_build_array('column',l.nspname,l.relname,a.attname,format_type(a.atttypid,a.atttypmod),
         a.attnum,a.attnotnull,a.attgenerated,a.attidentity,pg_get_expr(d.adbin,d.adrelid))::text
  FROM legacy l JOIN pg_attribute a ON a.attrelid=l.oid
  LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
  WHERE a.attnum>0 AND NOT a.attisdropped
  UNION ALL
  SELECT jsonb_build_array('constraint',l.nspname,l.relname,c.conname,c.convalidated,pg_get_constraintdef(c.oid))::text
  FROM legacy l JOIN pg_constraint c ON c.conrelid=l.oid
  UNION ALL
  SELECT jsonb_build_array('index',l.nspname,l.relname,i.indisvalid,i.indisready,pg_get_indexdef(i.indexrelid))::text
  FROM legacy l JOIN pg_index i ON i.indrelid=l.oid
  UNION ALL
  SELECT jsonb_build_array('trigger',l.nspname,l.relname,t.tgisinternal,t.tgenabled,pg_get_triggerdef(t.oid))::text
  FROM legacy l JOIN pg_trigger t ON t.tgrelid=l.oid
)
SELECT count(*) AS legacy_catalog_items,
       encode(sha256(convert_to(coalesce(string_agg(item,E'\n' ORDER BY item COLLATE "C"),''),'UTF8')),'hex') AS legacy_catalog_sha256
FROM metadata;

SELECT c.conname,t.tgname,t.tgisinternal,t.tgenabled,t.tgfoid::regprocedure AS routine,
       c.conrelid::regclass AS fk_owner_table
FROM pg_trigger t JOIN pg_constraint c ON c.oid=t.tgconstraint
WHERE t.tgrelid=to_regclass('shopsure_auth."user"')
ORDER BY 1,2;

COMMIT;
