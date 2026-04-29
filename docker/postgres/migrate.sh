#!/usr/bin/env sh
# Apply the Memora schema, migrations and storage policies. Idempotent —
# safe to re-run on every container start. Runs as a one-shot init service
# AFTER gotrue + storage-api have created their own schemas / tables.
set -eu

DB="${POSTGRES_DB:-postgres}"
HOST="${POSTGRES_HOST:-db}"
PORT="${POSTGRES_PORT:-5432}"
USER="${POSTGRES_USER:-supabase_admin}"
PSQL_FLAGS="-v ON_ERROR_STOP=1 -h ${HOST} -p ${PORT} -U ${USER} -d ${DB}"

# Wait for the auth + storage services to have created their schemas so
# our FKs against auth.users (and storage RLS) work.
until psql ${PSQL_FLAGS} -tAc "SELECT to_regclass('auth.users') IS NOT NULL" 2>/dev/null | grep -q t; do
  echo "[memora-migrate] waiting for auth.users…"
  sleep 2
done
until psql ${PSQL_FLAGS} -tAc "SELECT to_regclass('storage.buckets') IS NOT NULL" 2>/dev/null | grep -q t; do
  echo "[memora-migrate] waiting for storage.buckets…"
  sleep 2
done

echo "[memora-migrate] applying schema.sql"
psql ${PSQL_FLAGS} -f /memora/sql/00_schema.sql

echo "[memora-migrate] applying migrations"
for f in $(ls /memora/sql/migrations/*.sql 2>/dev/null | sort); do
  echo "[memora-migrate]   -> ${f}"
  psql ${PSQL_FLAGS} -f "${f}" || true
done

echo "[memora-migrate] applying storage.sql"
psql ${PSQL_FLAGS} -f /memora/sql/02_storage.sql

# Re-grant permissions so PostgREST and the storage API can see everything
# we just created.
psql ${PSQL_FLAGS} <<SQL
-- public schema (Memora tables)
GRANT ALL ON ALL TABLES    IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

-- auth schema (read-only for the JWT roles, used by RLS policies)
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT SELECT ON auth.users TO anon, authenticated, service_role;

-- storage schema (storage-api switches into the JWT role per request).
GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES    IN SCHEMA storage TO anon, authenticated, service_role;
GRANT USAGE, SELECT                  ON ALL SEQUENCES IN SCHEMA storage TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR USER supabase_storage_admin IN SCHEMA storage
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR USER supabase_storage_admin IN SCHEMA storage
  GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
SQL

echo "[memora-migrate] done"
