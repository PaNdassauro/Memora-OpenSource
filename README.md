<p align="center">
  <img src="public/memora-logo.png" alt="Memora" width="120" />
</p>

<h1 align="center">Memora</h1>

<p align="center">
  Self-hosted photo library with EXIF-aware albums, map view, bulk import,
  technical sheets, and on-device face recognition. Everything runs locally
  on Docker — no cloud accounts, no SaaS dependencies.
</p>

> Memora started as an internal tool. This is the open-source release:
> company-specific login, branding, and storage URLs have been replaced
> with environment variables, and the entire stack (database, auth,
> storage, edge functions, frontend, ML service) ships as a single
> `docker compose up`.

## Features

- Photos: EXIF parsing (date, camera, GPS), HEIC/RAW support, video posters.
- Albums: nested sub-albums, technical sheets (custom templates), tags.
- Map: clustered map view of every geo-tagged photo.
- Search: filter by camera, place, tag, person.
- Bulk import: drop a `Country / City / Event / *.jpg` ZIP and Memora builds
  the album tree for you.
- Favorites, archive, and trash with auto-cleanup after 30 days.
- AI photo descriptions via OpenAI (optional).
- Face detection / recognition via the bundled `ml-service` container
  (optional).

## Architecture (everything local)

```
┌──────────────────────────────────────────────────────────────────────┐
│  docker compose up                                                   │
│                                                                      │
│  ┌────────────┐   ┌──────────┐   ┌────────────┐   ┌──────────────┐   │
│  │  Frontend  │──▶│  Gateway │──▶│  Auth      │   │   Postgres   │   │
│  │  (Nginx)   │   │  (Nginx) │──▶│  PostgREST │──▶│  + pg_cron   │   │
│  └────────────┘   └──────────┘──▶│  Storage   │   └──────────────┘   │
│                                  │  Functions │                      │
│                                  └────────────┘                      │
│                                                                      │
│   Photos live on a Docker volume — no S3, no Backblaze, no AWS.      │
│                                                                      │
│   Optional: ml-service (Python + InsightFace) for face recognition.  │
└──────────────────────────────────────────────────────────────────────┘
```

| Piece          | What it does                                       | Container             |
| -------------- | -------------------------------------------------- | --------------------- |
| `db`           | Postgres 15 with the Memora schema and pg_cron.    | `supabase/postgres`   |
| `auth`         | Email + password sign-up / sign-in.                | `supabase/gotrue`     |
| `rest`         | Auto-generated REST API on top of the schema.      | `postgrest/postgrest` |
| `storage`      | File uploads / downloads on a local volume.        | `supabase/storage-api`|
| `functions`    | Deno runtime for Edge Functions.                   | `supabase/edge-runtime`|
| `gateway`      | Single ingress that routes traffic to the others.  | `nginx`               |
| `frontend`     | The Vite SPA, built once and served by Nginx.      | built locally         |
| `ml-service`   | Optional face detection / recognition.             | built locally         |

## Quick start

You only need Docker (Compose v2) and `openssl`. No Node, Postgres, or
Supabase CLI required for the runtime.

```bash
git clone https://github.com/your-fork/memora.git
cd memora
./scripts/bootstrap.sh
```

That's it. The script generates `.env` with strong random secrets, mints
the anon + service-role JWTs, builds the frontend + ml-service images,
and brings up the whole stack. After a minute or two open
<http://localhost:8080>, click **Cadastre-se**, and create the first
account.

If you'd rather do it by hand:

```bash
cp .env.example .env
# fill in JWT_SECRET, POSTGRES_PASSWORD, ML_SERVICE_TOKEN
./scripts/generate-keys.sh >> .env
docker compose up -d --build
``` To make yourself an admin
(needed for the face-recognition admin panel):

```bash
docker compose exec db psql -U postgres -d postgres \
  -c "update public.profiles set is_admin = true;"
```

The Supabase API is on <http://localhost:8000>. Photos and thumbnails are
stored on the `storage-data` Docker volume; the database lives on `db-data`.

### Stopping and resetting

```bash
docker compose down            # keep your data
docker compose down -v         # nuke everything (database + photos)
```

## Development

If you want to hack on the frontend with hot reload while still using the
local Supabase stack:

```bash
docker compose up -d db auth rest storage functions gateway ml-service
npm install
echo "VITE_SUPABASE_URL=http://localhost:8000"            > .env.local
echo "VITE_SUPABASE_ANON_KEY=$(grep ^ANON_KEY= .env | cut -d= -f2)" >> .env.local
npm run dev    # Vite on http://localhost:5173
```

## Production tips

- Put the gateway behind a TLS reverse proxy (Caddy or Traefik). Update
  `SITE_URL`, `PUBLIC_SUPABASE_URL`, and `ADDITIONAL_REDIRECT_URLS` in
  `.env` to match.
- Schedule `cleanup-trash` so deleted photos are purged after 30 days.
  With pg_cron:

```sql
select cron.schedule(
  'memora-cleanup-trash', '0 3 * * *',
  $$ select net.http_post(
       url := 'http://gateway:8000/functions/v1/cleanup-trash',
       headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.service_role_key'))
     ) $$
);
```

- Back up two volumes: `db-data` (Postgres) and `storage-data` (photos).
  `docker run --rm -v memora_db-data:/data -v $(pwd):/backup alpine tar -czf /backup/db.tgz /data` is a fine starting point.

## Configuration reference

| Variable                  | Required | Purpose                                              |
| ------------------------- | :------: | ---------------------------------------------------- |
| `POSTGRES_PASSWORD`       |    ✓     | Postgres superuser password.                         |
| `JWT_SECRET`              |    ✓     | Shared secret for Auth, REST, and Storage.           |
| `ANON_KEY`                |    ✓     | JWT for anonymous frontend traffic.                  |
| `SERVICE_ROLE_KEY`        |    ✓     | JWT used by Edge Functions and admin tooling.        |
| `PUBLIC_SUPABASE_URL`     |          | Public URL of the gateway. Default `http://localhost:8000`. |
| `SITE_URL`                |          | URL of the frontend, used in Auth emails.            |
| `MEMORA_PORT`             |          | Host port for the frontend (default 8080).           |
| `SUPABASE_PORT`           |          | Host port for the gateway API (default 8000).        |
| `MAILER_AUTOCONFIRM`      |          | Skip email verification (default `true`).            |
| `DISABLE_SIGNUP`          |          | Set to `true` after creating your accounts.          |
| `SMTP_*`                  |          | Optional SMTP for password resets.                   |
| `OPENAI_API_KEY`          |          | Enables AI photo descriptions.                       |
| `ML_SERVICE_TOKEN`        |          | Required if you use the face-recognition service.    |

A complete annotated list lives in [.env.example](.env.example).

## Authentication

Memora uses Supabase Auth with email + password. To add an OAuth provider
(Google, GitHub, etc.), set the matching `GOTRUE_EXTERNAL_<PROVIDER>_*`
environment variables on the `auth` service in `docker-compose.yml` and
add a button in [src/pages/AuthPage.tsx](src/pages/AuthPage.tsx) calling
`supabase.auth.signInWithOAuth({ provider: '<provider>' })`.

The `/auth/callback` route is generic and works with any provider.

## Project layout

```
src/                  # Vite + React app
  pages/              # Route components
  components/         # UI building blocks (shadcn-style)
  stores/             # Zustand stores (auth, photos, …)
  lib/                # Supabase client, EXIF helpers, storage helpers, i18n
supabase/
  schema.sql          # Base schema + RLS + profile trigger
  storage.sql         # Storage buckets + policies
  migrations/         # Incremental migrations (auto-applied at first boot)
  functions/          # Edge Functions (Deno)
ml-service/           # Optional Python face-recognition service
docker/               # Compose-side configuration (Nginx, init scripts)
scripts/              # Helper scripts (key generation, etc.)
docker-compose.yml    # Full stack
```

## License

[MIT](LICENSE).
