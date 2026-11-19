-- READ ONLY. Run after each allowed file, or on an isolated rehearsal.
-- The legacy FK effect is a STOP under the current shadow-only scope.
BEGIN READ ONLY;
SET LOCAL statement_timeout='10s';
SET LOCAL lock_timeout='1s';
SET LOCAL search_path=pg_catalog;

SELECT pg_backend_pid() AS backend_pid,current_database() AS db,
       EXISTS (SELECT 1 FROM pg_locks WHERE pid=pg_backend_pid() AND locktype='advisory'
               AND classid=0 AND objid=291437812 AND objsubid=1 AND granted) AS release_lock_held;

WITH shadow AS (
  SELECT c.oid,c.relname FROM pg_class c
  WHERE c.relnamespace=to_regnamespace('ss_next') AND c.relkind IN ('r','p')
)
SELECT (SELECT count(*) FROM shadow) AS shadow_tables,
       (SELECT count(*) FROM pg_index i JOIN shadow s ON s.oid=i.indrelid) AS shadow_indexes,
       (SELECT count(*) FROM pg_index i JOIN shadow s ON s.oid=i.indrelid WHERE NOT i.indisvalid OR NOT i.indisready) AS invalid_indexes,
       (SELECT count(*) FROM pg_constraint c WHERE c.connamespace=to_regnamespace('ss_next') AND NOT convalidated) AS unvalidated_constraints,
       (SELECT count(*) FROM pg_proc p WHERE p.pronamespace=to_regnamespace('ss_next')) AS shadow_routines,
       (SELECT count(*) FROM pg_trigger t JOIN shadow s ON s.oid=t.tgrelid WHERE NOT t.tgisinternal) AS shadow_user_triggers,
       (SELECT count(*) FROM pg_trigger t JOIN pg_constraint c ON c.oid=t.tgconstraint
        JOIN shadow s ON s.oid=c.conrelid JOIN pg_class target ON target.oid=t.tgrelid
        WHERE target.relnamespace<>to_regnamespace('ss_next')) AS triggers_on_legacy_relations;

SELECT CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee,
       a.privilege_type
FROM pg_namespace n CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) a
WHERE n.nspname='ss_next' ORDER BY 1,2;

SELECT c.relname AS non_owner_relation_acl,
       CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee,a.privilege_type
FROM pg_class c CROSS JOIN LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
WHERE c.relnamespace=to_regnamespace('ss_next') AND c.relkind IN ('r','p') AND a.grantee<>c.relowner
ORDER BY 1,2,3;

-- Usable as the shadow owner or a designated SELECT-only audit role. Any denial is missing evidence.
DO $audit$
DECLARE relation record; occupied boolean;
BEGIN
  IF EXISTS (
    SELECT FROM pg_namespace n
    CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) a
    WHERE n.nspname='ss_next' AND a.grantee<>n.nspowner
  ) OR EXISTS (
    SELECT FROM pg_class c
    CROSS JOIN LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
    WHERE c.relnamespace=to_regnamespace('ss_next') AND c.relkind IN ('r','p')
      AND a.grantee<>c.relowner
  ) OR EXISTS (
    SELECT FROM pg_class c JOIN pg_attribute col ON col.attrelid=c.oid
    CROSS JOIN LATERAL aclexplode(col.attacl) a
    WHERE c.relnamespace=to_regnamespace('ss_next') AND a.grantee<>c.relowner
  ) OR EXISTS (
    SELECT FROM pg_type t CROSS JOIN LATERAL aclexplode(t.typacl) a
    WHERE t.typnamespace=to_regnamespace('ss_next') AND a.grantee<>t.typowner
      AND (a.grantee<>0 OR a.privilege_type<>'USAGE' OR a.is_grantable)
  ) THEN
    RAISE EXCEPTION 'Unexpected non-owner shadow privileges';
  END IF;

  FOR relation IN SELECT c.relname FROM pg_class c
    WHERE c.relnamespace=to_regnamespace('ss_next') AND c.relkind IN ('r','p')
  LOOP
    EXECUTE format('SELECT EXISTS (SELECT FROM ss_next.%I)',relation.relname) INTO occupied;
    IF occupied THEN RAISE EXCEPTION 'Shadow table is populated: %',relation.relname; END IF;
  END LOOP;
END
$audit$;

COMMIT;
