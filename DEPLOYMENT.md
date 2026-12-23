# Deploying to Vercel

**Current production:** https://bihar-air-quality.vercel.app (Vercel team `sheepy6`, project `bihar-air-quality`). The database is Neon Postgres `bihar-air-quality-db`, added through the Vercel integration, which sets `DATABASE_URL` automatically.

One Vercel project serves both parts on the same domain (configured in `vercel.json` using Vercel Services, which is in beta on all plans):

| Path | Service | What runs |
|---|---|---|
| `/api/*`, `/admin/*`, `/static/*` | `backend` (`backend/`) | Django 5.2 + DRF as a Python function (WSGI `config.wsgi:application`) |
| everything else | `frontend` (`frontend/`) | Vite build of the React app, with an SPA fallback to `index.html` |

Because both parts share one origin, the frontend needs no API URL. It calls `/api/v1` by default, so no CORS setup or cross-site cookies are needed, and the chatbot's session memory works.

The API is stateless per request: JWT auth, sessions stored in the database, and no background workers or local files. That makes it suitable for a serverless function. Analytics responses are cached at the CDN (`s-maxage=86400`, `stale-while-revalidate`), so most page loads never reach Django.

## 1. Database (Postgres)

The production database must be reachable from Vercel. Any hosted Postgres works; Neon's free tier is enough (the data is about 77k rows).

1. Create a database and copy its connection string, e.g. `postgresql://user:pass@host/db?sslmode=require`.
2. Rebuild the local backend image once, so it includes the Postgres driver (`psycopg`): `docker compose build backend && docker compose up -d backend`.
3. Create the tables in Postgres:
   ```sh
   docker exec -e DATABASE_URL="<connection string>" air_backend python manage.py migrate
   ```
4. Copy the monitoring data from local MySQL. Only the `air` reference and measurement tables are copied; user accounts and export logs are not.
   ```sh
   docker exec air_backend python manage.py dumpdata air.Country air.State air.District air.Station air.AirQualityData --output /tmp/aq_data.json
   docker exec -e DATABASE_URL="<connection string>" air_backend python manage.py loaddata /tmp/aq_data.json
   ```
   `loaddata` inserts one row per round trip, which takes hours against a remote database. To load in batches of 2,000 rows instead (about 25 seconds), run the fixture through `bulk_create`, as the initial production load did. To check the result, `/api/v1/analytics/meta/` should report 36 stations and the years 2019–2024.
6. Redeploy after loading. Analytics responses are cached at the edge per deployment, so an empty response cached before the load would otherwise persist.
5. Optional: create an admin account with `docker exec -it -e DATABASE_URL="<connection string>" air_backend python manage.py createsuperuser`.

## 2. Vercel project

Import the Git repository in the Vercel dashboard, or run `npx vercel` from the repository root. Keep the root directory as the repository root, because `vercel.json` lives there.

Set these environment variables under Project → Settings → Environment Variables, for Production and Preview:

| Name | Value |
|---|---|
| `DJANGO_SECRET_KEY` | a new random value: `python -c "import secrets; print(secrets.token_urlsafe(64))"` |
| `DJANGO_DEBUG` | `false` |
| `DATABASE_URL` | the Postgres connection string |
| `DJANGO_ALLOWED_HOSTS` | your custom domain if you add one, e.g. `aq.example.org`. The `*.vercel.app` hostnames are added automatically from Vercel's system variables. |
| `CSRF_TRUSTED_ORIGINS` | only for a custom domain: `https://aq.example.org` |

Do **not** set `VITE_API_BASE_URL` in production.

## 3. Verify the deployment

- `https://<project>.vercel.app/api/v1/analytics/meta/` returns JSON.
- The landing page shows live figures, such as mean AQI 160.
- Registering, signing in, and the dashboard filters work.
- The map, the CSV export, and the chatbot (e.g. "PM2.5 in Patna 2022") work.

## Secrets

- `.env` files are git-ignored and excluded from Vercel uploads (`.vercelignore`). Only the `*.env.example` files are committed.
- Local docker-compose reads the MySQL password from the root `.env` (see `.env.example`).
- Earlier commits contain the old Django `SECRET_KEY` and the local MySQL root password. Production uses a new `DJANGO_SECRET_KEY`. Change the MySQL password wherever it is reused, and consider rewriting history before making the repository public.
