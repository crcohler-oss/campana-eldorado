#!/usr/bin/env bash
# Prueba migraciones + seed + tests pgTAP en un Postgres temporal, sin Docker ni Supabase CLI.
# Requiere: PostgreSQL 16+ con PostGIS y pgTAP (paquetes postgresql-16-postgis-3 y postgresql-16-pgtap)
# y pg_prove. Con Docker disponible, preferí `npm run test:db` (Supabase local real).
set -euo pipefail

raiz="$(cd "$(dirname "$0")/.." && pwd)"
bin="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
dir="$(mktemp -d)"
puerto="${PG_PORT:-54329}"
usuario="$(id -un)"

limpiar() { "$bin/pg_ctl" -D "$dir/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"; }
trap limpiar EXIT

# initdb y postgres no corren como root.
correr() { if [ "$usuario" = root ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
[ "$usuario" = root ] && chown postgres "$dir"

correr "$bin/initdb" -D "$dir/data" -U postgres -A trust >/dev/null
correr "$bin/pg_ctl" -D "$dir/data" -o "-p $puerto -k $dir -c listen_addresses=''" -l "$dir/log" -w start >/dev/null

export PGHOST="$dir" PGPORT="$puerto" PGUSER=postgres PGDATABASE=postgres
psql_q() { psql -q -v ON_ERROR_STOP=1 -X "$@"; }

psql_q -f "$raiz/scripts/supabase_shim.sql"
psql_q -c "alter database postgres set search_path = public, extensions"
for m in "$raiz"/supabase/migrations/*.sql; do
  echo "migración: $(basename "$m")"
  psql_q -f "$m"
done
echo "seed: supabase/seed.sql"
psql_q -f "$raiz/supabase/seed.sql"

pg_prove --ext .sql -r "$raiz/supabase/tests/database"
