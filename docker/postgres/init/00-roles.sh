#!/usr/bin/env bash
# Create the roles, schemas and extensions that the Supabase services need.
# Runs once, on first container start, when the data directory is empty.
set -euo pipefail

PASS="${POSTGRES_PASSWORD:?POSTGRES_PASSWORD must be set}"
JWT="${JWT_SECRET:?JWT_SECRET must be set}"
DB="${POSTGRES_DB:-postgres}"

# The supabase/postgres image bootstraps with `supabase_admin` as the
# superuser. Connect as that user and create everything else.
PSQL=(psql -v ON_ERROR_STOP=1 --username supabase_admin --dbname "${DB}")

echo "[memora-init] creating roles"
"${PSQL[@]}" <<SQL
-- Some Supabase extensions expect a "postgres" role. Create it as a
-- harmless superuser-equivalent so scripts that hard-code it work.
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres') THEN
    CREATE ROLE postgres LOGIN SUPERUSER PASSWORD '${PASS}';
  END IF;
END
\$\$;

-- Authenticator: PostgREST entry user. Uses NOINHERIT so it has to
-- explicitly switch to anon / authenticated / service_role per request.
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticator') THEN
    CREATE ROLE authenticator NOINHERIT LOGIN PASSWORD '${PASS}';
  ELSE
    ALTER ROLE authenticator WITH LOGIN PASSWORD '${PASS}';
  END IF;
END
\$\$;

-- Target roles PostgREST switches into. NOLOGIN — only reachable via
-- SET ROLE inside a transaction.
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
  END IF;
END \$\$;

GRANT anon, authenticated, service_role TO authenticator;

-- GoTrue runs as supabase_auth_admin and owns the auth schema.
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    CREATE ROLE supabase_auth_admin LOGIN CREATEROLE PASSWORD '${PASS}' NOINHERIT;
  ELSE
    ALTER ROLE supabase_auth_admin WITH LOGIN PASSWORD '${PASS}';
  END IF;
END \$\$;

CREATE SCHEMA IF NOT EXISTS auth AUTHORIZATION supabase_auth_admin;
GRANT USAGE ON SCHEMA auth TO supabase_auth_admin;
GRANT ALL PRIVILEGES ON SCHEMA auth TO supabase_auth_admin;
ALTER ROLE supabase_auth_admin SET search_path = auth, public;

-- storage-api runs as supabase_storage_admin and owns the storage schema.
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_storage_admin') THEN
    CREATE ROLE supabase_storage_admin LOGIN CREATEROLE PASSWORD '${PASS}' NOINHERIT;
  ELSE
    ALTER ROLE supabase_storage_admin WITH LOGIN PASSWORD '${PASS}';
  END IF;
END \$\$;

CREATE SCHEMA IF NOT EXISTS storage AUTHORIZATION supabase_storage_admin;
GRANT USAGE ON SCHEMA storage TO supabase_storage_admin;
GRANT ALL PRIVILEGES ON SCHEMA storage TO supabase_storage_admin;
GRANT ALL PRIVILEGES ON DATABASE ${DB} TO supabase_storage_admin, supabase_auth_admin;
ALTER ROLE supabase_storage_admin SUPERUSER;
ALTER ROLE supabase_auth_admin SUPERUSER;

-- Allow PostgREST + the anon/authenticated/service_role roles to read
-- through the auth schema (used by RLS policies that call auth.uid()).
GRANT USAGE ON SCHEMA auth TO authenticator, anon, authenticated, service_role;

-- Make sure new tables in public are reachable by PostgREST roles.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;

-- Expose the JWT secret so RLS helpers can verify tokens.
ALTER DATABASE ${DB} SET "app.jwt_secret" TO '${JWT}';
ALTER DATABASE ${DB} SET "app.settings.jwt_secret" TO '${JWT}';

-- Required extensions. pg_cron is optional — enable manually after boot
-- if you want database-scheduled jobs.
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;
SQL

echo "[memora-init] roles + extensions ready"
