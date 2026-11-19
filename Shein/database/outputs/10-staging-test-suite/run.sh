#!/usr/bin/env bash
# STAGING-ONLY TEST. Creates a brand-new private PostgreSQL cluster with synthetic data.
set -euo pipefail
here=$(cd -- "$(dirname -- "$0")" && pwd)
root=$(git -C "$here" rev-parse --show-toplevel)
migrations="$here/../09-proposed-migrations"
pg_bin=${PG_BIN:-$(pg_config --bindir)}
work=$(mktemp -d /tmp/shopsure-architecture.XXXXXXXX)
chmod 700 "$work"
cleanup() {
  "$pg_bin/pg_ctl" -D "$work/data" -m fast -w stop >/dev/null 2>&1 || true
  printf 'Local evidence directory: %s\n' "$work"
}
trap cleanup EXIT
unset PGHOST PGHOSTADDR PGPORT PGUSER PGPASSWORD PGSERVICE PGSERVICEFILE PGOPTIONS PGDATABASE PGSSLMODE PGREQUIREAUTH
"$pg_bin/initdb" -D "$work/data" -A trust --no-locale --encoding=UTF8 >"$work/init.log"
"$pg_bin/pg_ctl" -D "$work/data" -l "$work/server.log" -o "-c listen_addresses= -k $work" -w start
"$pg_bin/createdb" -h "$work" shopsure_lab
psql=("$pg_bin/psql" -X -h "$work" -d shopsure_lab -v ON_ERROR_STOP=1)
"${psql[@]}" -Atc "select version()" | tee "$work/version.txt"
for file in "$root"/apps/api/migrations/[0-9]*.sql "$migrations"/0{10,20,30,40,50}-*.sql; do
  "${psql[@]}" -qf "$file"
done
"${psql[@]}" -qf "$migrations/000-read-only.sql" >"$work/catalog.txt"
"${psql[@]}" -qf "$here/fixtures.sql"
for id in 1 2; do
  "${psql[@]}" -qAtc "begin; select ss_next.reserve_line(l.order_id,l.id,s.location_id,1) from ss_next.order_lines l cross join ss_next.stock s where l.title='test-$id'; select pg_sleep(0.4); commit" >"$work/reserve-$id.txt" 2>&1 &
  if [[ $id == 1 ]]; then first=$!; else second=$!; fi
done
status1=0; wait "$first" || status1=$?
status2=0; wait "$second" || status2=$?
if [[ $status1 == 0 && $status2 != 0 ]]; then loser=2
elif [[ $status1 != 0 && $status2 == 0 ]]; then loser=1
else cat "$work"/reserve-*.txt; exit 1; fi
grep -q stock_unavailable "$work/reserve-$loser.txt"
echo 'PASS two independent connections, one last-unit reservation'
"${psql[@]}" -qf "$here/assertions.sql"
"${psql[@]}" -qf "$migrations/070-validate-shadow.sql" >"$work/reconciliation.txt"
"${psql[@]}" -qf "$here/benchmark.sql" >"$work/explain.txt"
"$pg_bin/pg_dump" -h "$work" -Fc -f "$work/shopsure_lab.dump" shopsure_lab
"$pg_bin/createdb" -h "$work" shopsure_restore
"$pg_bin/pg_restore" -h "$work" --exit-on-error -d shopsure_restore "$work/shopsure_lab.dump"
for db in shopsure_lab shopsure_restore; do
  "$pg_bin/psql" -X -h "$work" -d "$db" -v ON_ERROR_STOP=1 -qAtf "$here/fingerprint.sql" >"$work/$db.fingerprint"
done
diff -u "$work/shopsure_lab.fingerprint" "$work/shopsure_restore.fingerprint"
echo 'PASS synthetic logical dump/restore and invariant fingerprints'
