#!/usr/bin/env bash
# Synthetic release regression. Always creates and stops a new Unix-socket-only cluster.
set -euo pipefail
here=$(cd -- "$(dirname -- "$0")" && pwd)
root=$(cd -- "$here/../../.." && pwd)
proposed="$here/../outputs/09-proposed-migrations"
pg_bin=${PG_BIN:-$(pg_config --bindir)}
work=$(mktemp -d /tmp/shopsure-shadow-v2.XXXXXXXX)
trap '"$pg_bin/pg_ctl" -D "$work/data" -m fast -w stop >/dev/null 2>&1 || true; printf "Synthetic evidence: %s\n" "$work"' EXIT
for variable in $(compgen -v PG); do unset "$variable"; done
"$pg_bin/initdb" -D "$work/data" -A trust --no-locale --encoding=UTF8 >"$work/init.log"
"$pg_bin/pg_ctl" -D "$work/data" -l "$work/server.log" -o "-c listen_addresses= -k $work -c autovacuum=off" -w start
"$pg_bin/createdb" -h "$work" shopsure_lab
psql=("$pg_bin/psql" -X -h "$work" -d shopsure_lab -v ON_ERROR_STOP=1 -qAt)
test "$("${psql[@]}" -c 'show server_version_num')" = 180007

"${psql[@]}" -c "CREATE ROLE shadow_owner; CREATE ROLE legacy_api; CREATE ROLE legacy_reader;
  GRANT legacy_reader TO legacy_api; GRANT CREATE ON DATABASE shopsure_lab TO shadow_owner;
  CREATE SCHEMA shopsure_migrations;
  CREATE TABLE shopsure_migrations.applied(name text PRIMARY KEY, checksum text NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT now());"
for file in "$root"/apps/api/migrations/[0-9]*.sql; do
  name=${file##*/}
  digest=$(sed 's/\r$//' "$file" | sha256sum | cut -d ' ' -f1)
  expected=$(awk -v path="apps/api/migrations/$name" '$2==path { print $1 }' "$here/source-sha256.txt")
  test "$digest" = "$expected"
  "${psql[@]}" -f "$file" -c "INSERT INTO shopsure_migrations.applied(name,checksum) VALUES ('$name','$digest')"
done
"${psql[@]}" -c 'GRANT USAGE ON SCHEMA shopsure, shopsure_auth TO legacy_reader;
  GRANT SELECT ON shopsure.orders, shopsure_auth.session TO legacy_reader;'

while read -r digest relative_path; do
  [[ "$digest" == \#* ]] && continue
  actual=$(sed 's/\r$//' "$root/$relative_path" | sha256sum | cut -d ' ' -f1)
  test "$actual" = "$digest"
done < "$here/shadow-v2-sha256.txt"

snapshot() {
  "${psql[@]}" -f "$here/legacy-catalog.sql" >"$work/$1.catalog"
  "$pg_bin/pg_dump" -h "$work" -d shopsure_lab --schema-only --exclude-schema=ss_next \
    --restrict-key=ShopSureSyntheticRegression >"$work/$1.schema"
  "${psql[@]}" -c 'TABLE shopsure_migrations.applied ORDER BY name' >"$work/$1.ledger"
}
counts() {
  "${psql[@]}" -c "SELECT count(DISTINCT c.oid),count(i.indexrelid)
    FROM pg_class c LEFT JOIN pg_index i ON i.indrelid=c.oid
    WHERE c.relnamespace=to_regnamespace('ss_next') AND c.relkind='r'"
}

# Reproduce the old defect in a rolled-back transaction against the same legacy catalog.
trigger_count='SELECT count(*) FROM pg_trigger WHERE tgrelid='"'shopsure_auth.\"user\"'"'::regclass'
before=$("${psql[@]}" -c "$trigger_count")
{ sed '$d' "$proposed/010-foundation.sql"; printf '%s;\nROLLBACK;\n' "$trigger_count"; } >"$work/original.sql"
test "$("${psql[@]}" -f "$work/original.sql")" -eq "$((before+2))"
test "$(counts)" = '0|0'
snapshot before

# Interrupt slice 021 after its DDL, before COMMIT. 011 must survive and 021 must roll back.
{ sed '$d' "$proposed/021-commerce-shadow.sql"; printf 'SELECT 1/0;\nCOMMIT;\n'; } >"$work/interrupted.sql"
lock_sql='SELECT pg_advisory_lock(291437812); SET ROLE shadow_owner;'
shadow_prefix() {
  "$pg_bin/pg_dump" -h "$work" -d shopsure_lab --schema-only --schema=ss_next \
    --restrict-key=ShopSureSyntheticRegression >"$work/$1.prefix"
}
"${psql[@]}" -c "$lock_sql" -f "$proposed/011-foundation-shadow.sql"
shadow_prefix before
if "${psql[@]}" -c "$lock_sql" -f "$work/interrupted.sql" >"$work/interrupted.log" 2>&1; then
  echo 'Expected interruption to fail' >&2
  exit 1
fi
grep -q 'division by zero' "$work/interrupted.log"
shadow_prefix after
diff -u "$work/before.prefix" "$work/after.prefix"
test "$(counts | cut -d '|' -f1)" = 23
test "$("${psql[@]}" -c 'SELECT count(*) FROM pg_locks WHERE locktype=$$advisory$$ AND classid=0 AND objid=291437812')" = 0
"${psql[@]}" -c "$lock_sql" -f "$proposed/021-commerce-shadow.sql" -f "$proposed/031-payments-and-fulfilment-shadow.sql" \
  -f "$proposed/040-discovery-and-operations.sql" -f "$here/02-DbGate-shadow-scope.sql" \
  -c 'SELECT pg_advisory_unlock(291437812);' >"$work/scope.txt"
test "$(counts)" = '71|184'
grep -Fxq '71|184|0|0|0|0|0' "$work/scope.txt"
test "$("${psql[@]}" -c "$trigger_count")" = "$before"
# Verify the privilege gate fails even if a grant is unusable through the schema.
"${psql[@]}" -c 'SET ROLE shadow_owner; GRANT SELECT ON ss_next.subjects TO legacy_reader;'
if "${psql[@]}" -f "$here/02-DbGate-shadow-scope.sql" >"$work/acl-deny.log" 2>&1; then
  echo 'Unexpected ACL passed scope validation' >&2
  exit 1
fi
grep -q 'Unexpected non-owner shadow privileges' "$work/acl-deny.log"
"${psql[@]}" -c 'SET ROLE shadow_owner; REVOKE SELECT ON ss_next.subjects FROM legacy_reader;'
snapshot after
for check in catalog schema ledger; do diff -u "$work/before.$check" "$work/after.$check"; done
echo 'PASS exact legacy catalogs, schema dump and migration ledger; zero legacy trigger changes'

"${psql[@]}" -c 'SET ROLE legacy_api; SELECT poll_url FROM shopsure.orders LIMIT 0;
  SELECT id FROM shopsure_auth.session LIMIT 0;'
if "${psql[@]}" -c 'SET ROLE legacy_api; SELECT id FROM ss_next.subjects;' >"$work/deny.log" 2>&1; then
  echo 'Legacy API acquired unintended shadow access' >&2
  exit 1
fi
grep -q 'permission denied for schema ss_next' "$work/deny.log"
test "$("${psql[@]}" -c "SELECT has_schema_privilege('legacy_api','ss_next','USAGE'),
  has_schema_privilege('legacy_api','ss_next','CREATE'),
  has_schema_privilege('shadow_owner','shopsure_auth','USAGE')")" = 'f|f|f'

"${psql[@]}" -c "INSERT INTO ss_next.subjects(auth_user_id) VALUES ('missing-user'),(NULL),(NULL);
 INSERT INTO shopsure_auth.\"user\"(id,name,email,\"emailVerified\")
 VALUES ('unmapped','Synthetic','unmapped@example.invalid',true);"
test "$("${psql[@]}" -f "$here/03-identity-reconciliation.sql")" = '1|1'
if "${psql[@]}" -c "INSERT INTO ss_next.subjects(auth_user_id) VALUES ('missing-user')" >"$work/duplicate.log" 2>&1; then
  echo 'Duplicate external identity was accepted' >&2
  exit 1
fi
grep -q 'subjects_auth_user_id_key' "$work/duplicate.log"
echo 'PASS interrupted expansion, scoped grants, unique external ID and reconciliation gaps'
