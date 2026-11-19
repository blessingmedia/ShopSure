-- Exact same-database snapshot. Raw catalog rows include generated names, OIDs and flags.
-- Capture privately with psql -X -At -v ON_ERROR_STOP=1.
SET search_path=pg_catalog;
WITH namespaces AS (
  SELECT * FROM pg_namespace WHERE nspname IN ('shopsure','shopsure_auth','shopsure_migrations')
), relations AS (
  SELECT * FROM pg_class WHERE relnamespace IN (SELECT oid FROM namespaces)
), objects AS (
  SELECT 'namespace' AS kind,to_jsonb(n) AS entry FROM namespaces n
  UNION ALL SELECT 'relation',to_jsonb(r) FROM relations r
  UNION ALL SELECT 'attribute',to_jsonb(a) FROM pg_attribute a JOIN relations r ON r.oid=a.attrelid
  UNION ALL SELECT 'attrdef',to_jsonb(a) FROM pg_attrdef a JOIN relations r ON r.oid=a.adrelid
  UNION ALL SELECT 'constraint',to_jsonb(c) FROM pg_constraint c JOIN namespaces n ON n.oid=c.connamespace
  UNION ALL SELECT 'index',to_jsonb(i) FROM pg_index i JOIN relations r ON r.oid=i.indrelid
  UNION ALL SELECT 'trigger',to_jsonb(t) FROM pg_trigger t JOIN relations r ON r.oid=t.tgrelid
  UNION ALL SELECT 'policy',to_jsonb(p) FROM pg_policy p JOIN relations r ON r.oid=p.polrelid
  UNION ALL SELECT 'default_acl',to_jsonb(a) FROM pg_default_acl a
    WHERE a.defaclnamespace=0 OR a.defaclnamespace IN (SELECT oid FROM namespaces)
  UNION ALL SELECT 'event_trigger',to_jsonb(t) FROM pg_event_trigger t
  UNION ALL SELECT 'membership',to_jsonb(m) FROM pg_auth_members m
  UNION ALL SELECT 'role',to_jsonb(r) FROM pg_roles r
)
SELECT item FROM (SELECT jsonb_build_array(kind,entry)::text AS item FROM objects) entries
ORDER BY item COLLATE "C";
