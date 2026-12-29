#!/usr/bin/env bash
# supabase/test-shop/restore.sh SNAPSHOT.sql: puts the test project back to a snapshot (_context/test-shop.md).
# Empties every public table of the test project except the kept ones (tables.sh), loads the snapshot with triggers
# off (no status log, no rebuild per row), adds the fake orders. Touches only TEST_DB_URL.
# Env: TEST_DB_URL (store-test → Connect → Session pooler URI); STAGING_DB_URL optional: compares the two schemas first.
set -euo pipefail
snap="$1"
here="$(cd "$(dirname "$0")" && pwd)"
. "$here/tables.sh"
case "$TEST_DB_URL" in *hhpknvyfypqipxufmbys*) echo "TEST_DB_URL is the staging project: stop"; exit 1;; esac
if [ -n "${STAGING_DB_URL:-}" ]; then
  psql "$STAGING_DB_URL" -At -f "$here/columns.sql" > staging-columns.txt
  psql "$TEST_DB_URL" -At -f "$here/columns.sql" > test-columns.txt
  if ! diff staging-columns.txt test-columns.txt; then
    echo "The test project's schema differs from staging (lines above: < staging, > test). Apply the missing migrations to store-test first."
    exit 1
  fi
fi
kept="'$(echo $KEPT_TABLES | sed "s/ /','/g")'"
{
  echo "begin;"
  echo "set session_replication_role = replica;"
  echo "do \$\$ declare t text; begin
    for t in select tablename from pg_tables where schemaname = 'public' and tablename not in ($kept) loop
      execute format('truncate table public.%I restart identity cascade', t);
    end loop; end \$\$;"
  cat "$snap"
  echo "set session_replication_role = origin;"
  cat "$here/fake-orders.sql"
  echo "commit;"
} | psql "$TEST_DB_URL" -v ON_ERROR_STOP=1 -q
echo "restored: $(psql "$TEST_DB_URL" -At -c "select count(*) from public.listings") listings, $(psql "$TEST_DB_URL" -At -c "select count(*) from public.orders") fake orders"
