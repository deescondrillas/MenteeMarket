#!/usr/bin/env bash
# v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code
# Corre las migraciones y las pruebas contra un Postgres desechable.
#
#   ./supabase/tests/run_local.sh
#
# No toca la base de Supabase. Necesita postgresql@14 o mas nuevo instalado.
set -euo pipefail

PGBIN="${PGBIN:-/opt/homebrew/opt/postgresql@14/bin}"
export PATH="$PGBIN:$PATH"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="$(mktemp -d)"
SOCK=/tmp/mmtest-sock
PORT=55432

cleanup() { pg_ctl -D "$WORK/pgdata" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$WORK" "$SOCK"; }
trap cleanup EXIT

rm -rf "$SOCK"; mkdir -p "$SOCK"
initdb -D "$WORK/pgdata" -U postgres --auth=trust >/dev/null
pg_ctl -D "$WORK/pgdata" -o "-p $PORT -k $SOCK -c listen_addresses=''" -l "$WORK/pg.log" start >/dev/null
sleep 1
createdb -h "$SOCK" -p $PORT -U postgres menteemarket

# client_min_messages=warning calla los NOTICE de "drop ... if exists".
run() { PGOPTIONS='-c client_min_messages=warning' psql -h "$SOCK" -p $PORT -U postgres -d menteemarket -v ON_ERROR_STOP=1 "$@"; }

# Postgres 14 no conoce security_invoker (es de PG15+, que es lo que corre
# Supabase). Se quita solo para la prueba local; las vistas tambien filtran
# con is_tec() en su WHERE, asi que la prueba sigue siendo valida.
mkdir -p "$WORK/mig"
for f in "$ROOT"/supabase/migrations/*.sql; do
  sed 's/ with (security_invoker = true)//' "$f" > "$WORK/mig/$(basename "$f")"
done

run -q -f "$ROOT/supabase/tests/00_local_harness.sql"
for f in "$WORK"/mig/*.sql; do run -q -f "$f"; done

run -f "$ROOT/supabase/tests/01_flows.sql" | grep -E '^==|OK|FALLO'
run -q -c "truncate public.notifications, public.matches, public.listings, public.mentees cascade; delete from auth.users;"
run -f "$ROOT/supabase/tests/02_security.sql" | grep -E '^==|OK|FALLO'
