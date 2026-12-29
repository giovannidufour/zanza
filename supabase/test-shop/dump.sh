#!/usr/bin/env bash
# supabase/test-shop/dump.sh OUT.sql: the test shop snapshot (_context/test-shop.md). Reads staging, never writes it.
# Data only, schema public, without the private and kept tables (tables.sh). The schema of the test project comes
# from the migrations, applied there by hand like on staging; restore.sh stops if the two differ.
# Env: STAGING_DB_URL (Supabase → store-staging → Connect → Session pooler URI, IPv4).
set -euo pipefail
out="$1"
here="$(cd "$(dirname "$0")" && pwd)"
. "$here/tables.sh"
args=()
for t in $PRIVATE_TABLES $KEPT_TABLES; do args+=("--exclude-table=public.$t"); done
pg_dump "$STAGING_DB_URL" --data-only --schema=public --no-owner --no-privileges "${args[@]}" \
  | grep -v '^SET transaction_timeout' > "$out"
echo "snapshot: $(grep -c '^COPY ' "$out") tables, $(wc -c < "$out") bytes"
