#!/usr/bin/env bash
# Runs every migration and then the server checks (oauth-scope.sql, legal.sql, reviewer-hook.sql) in a throwaway Postgres on this computer.
# No Docker, no network, nothing on the live project. Needs initdb, pg_ctl and psql (brew install postgresql).
# The database exists only while this runs. Vector search and pg_cron aren't installed here, so they are stand-ins:
# this checks who may read and write what, not search results.   Run: supabase/tests/run-local.sh
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/msdb.XXXXXX")
trap 'pg_ctl -D "$tmp/d" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
export LC_ALL=C PGHOST="$tmp" PGUSER=postgres PGDATABASE=postgres PGOPTIONS='-c client_min_messages=error'
initdb -D "$tmp/d" -U postgres -A trust --no-sync >/dev/null
pg_ctl -D "$tmp/d" -w -l "$tmp/log" -o "-c listen_addresses='' -k $tmp -c fsync=off -c check_function_bodies=off" start >/dev/null
run() { psql -X -q -v ON_ERROR_STOP=1 "$@" >/dev/null; }
run -f local-shim.sql
for again in 1 2; do   # twice: every migration says it is safe to run more than once
  for m in ../migrations/*.sql; do
    sed -E -e '/^create extension/d' -e 's/extensions\.vector(\(1024\))?/text/g' "$m" | run -f - || { echo "FAIL migration $m (run $again)"; exit 1; }
  done
done
bad=0
for t in oauth-scope legal reviewer-hook; do
  out=$(psql -X -q -f "$t.sql" 2>&1 || true)   # these always end in an error that carries the results
  echo "$out" | grep -E '(pass|FAIL)$|ERROR' || true
  if ! grep -q 'pass$' <<<"$out" || grep -q 'FAIL$' <<<"$out"; then bad=1; echo "== $t.sql: FAILED"; else echo "== $t.sql: all passed"; fi
done
exit $bad
