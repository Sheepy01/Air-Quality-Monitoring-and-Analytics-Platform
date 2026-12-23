# Deploying to Vercel

**Current production:** https://bihar-air-quality.vercel.app (Vercel team `sheepy6`, project `bihar-air-quality`). The database is Neon Postgres `bihar-air-quality-db`, added through the Vercel integration, which sets `DATABASE_URL` automatically.

One Vercel project serves both parts on the same domain (configured in `vercel.json` using Vercel Services, which is in beta on all plans):

| Path | Service | What runs |
|---|---|---|
| `/api/*`, `/admin/*`, `/static/*` | `backend` (`backend/`) | Django 5.2 + DRF as a Python function (WSGI `config.wsgi:application`) |
| everything else | `frontend` (`frontend/`) | Vite build of the React app, with an SPA fallback to `index.html` |

Because both parts share one origin, the frontend needs no API URL. It calls `/api/v1` by default, so no CORS setup or cross-site cookies are needed. The sign-in session cookie and the CSRF cookie are first-party, which is what makes the session-based access control work.

The API keeps no state in the function itself: sign-in uses Django sessions stored in the database (an httpOnly cookie), and there are no background workers or local files. That makes it suitable for a serverless function. Responses for signed-in users are marked `Cache-Control: private, no-store`, so the CDN never stores or shares them. Only the public landing-page summary (`/api/v1/public/summary/`) is cached at the edge (`s-maxage=86400`, `stale-while-revalidate`). Access control is described in [section 4](#4-access-control).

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
   `loaddata` inserts one row per round trip, which takes hours against a remote database. To load in batches of 2,000 rows instead (about 25 seconds), run the fixture through `bulk_create`, as the initial production load did. To check the result, `/api/v1/public/summary/` should report 36 stations and the years 2019–2024 under `coverage`.
5. Redeploy after loading. The public summary is cached at the edge per deployment, so an empty response cached before the load would otherwise persist.
6. Create the first administrator: see [section 4](#4-access-control).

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

- `https://<project>.vercel.app/api/v1/public/summary/` returns JSON, and `/api/v1/analytics/meta/` returns `401` when signed out.
- The landing page shows live figures, such as mean AQI 160.
- Signing in and the dashboard filters work, for an administrator and for a Ministry Viewer.
- The map, the CSV export (administrator, or a viewer with export enabled), and the chatbot (e.g. "PM2.5 in Patna 2022") work.
- A Ministry Viewer sees no Export, User management or Data administration entries, and `/api/v1/analytics/export/` returns `403` for them.

## 4. Access control

There is no public registration. Every account is created by an administrator, and the server checks the account's role and permissions on every API request. The interface only mirrors those checks.

| Capability | Administrator | Ministry Viewer |
|---|---|---|
| Overview, AQI analytics, pollutants, health & exposure, map | yes | yes |
| CSV export (`/api/v1/analytics/export/`) | yes | per account, **off** by default |
| AirBot (`/api/v1/chat/`) | yes | per account, on by default |
| User management (`/users`, `/api/v1/auth/users/`) | yes | no |
| Data administration (Django admin, `/admin/`) | yes | no |

### First administrator

Run this once per database. The password never goes on the command line or into the repository; the command reads it from `PLATFORM_ADMIN_PASSWORD`, from an interactive prompt, or generates one.

```sh
# Generate a password into a file outside the repository (it must be changed at first sign-in)
docker exec -e DATABASE_URL="<connection string>" air_backend \
  python manage.py create_platform_admin --username <admin username> --full-name "<name>" \
  --generate --credentials-file /tmp/platform-admin.txt
docker cp air_backend:/tmp/platform-admin.txt ./platform-admin.txt   # read it, store it in a password manager, delete the file
docker exec air_backend rm /tmp/platform-admin.txt

# Or type the password at a prompt
docker exec -it -e DATABASE_URL="<connection string>" air_backend \
  python manage.py create_platform_admin --username <admin username>
```

`--promote` turns an existing account into an administrator. `--require-change` makes a typed or environment-supplied password temporary. Drop `-e DATABASE_URL=…` to run it against the local MySQL database.

### Creating Ministry Viewer accounts

1. Sign in as an administrator and open **User management** (`/users`).
2. Choose **New account**. Enter a username, name and organisation, and keep the access level **Ministry Viewer**.
3. Leave **Data export** off unless this person needs CSV downloads. AirBot is on by default and can be switched off.
4. Keep **Generate a strong password**. The temporary password is shown once, so share it through a secure channel. The user must choose their own password at first sign-in.

The same page resets passwords (which also ends the user's open sessions), switches export and AirBot per account, changes access levels (with a confirmation step), and deactivates or reactivates accounts. Every change applies from the user's next request; they don't need to sign in again. The server always keeps at least one active administrator, and an administrator can't demote or deactivate their own account.

### Session and sign-in settings

All are optional environment variables on the backend:

| Name | Default | Meaning |
|---|---|---|
| `SESSION_HOURS` | `8` | How long a sign-in lasts |
| `ACCOUNTS_LOCKOUT_FAILURES` | `5` | Failed attempts for one username before sign-in pauses |
| `ACCOUNTS_LOCKOUT_IP_FAILURES` | `20` | Failed attempts from one IP address before sign-in pauses |
| `ACCOUNTS_LOCKOUT_MINUTES` | `15` | Window and pause length |

In production (`DJANGO_DEBUG=false`), the session and CSRF cookies are `Secure`, the session cookie is `HttpOnly` and `SameSite=Lax`, and HSTS is sent. Passwords are stored as salted PBKDF2 hashes, need at least 10 characters, and are checked against common passwords.

## Secrets

- `.env` files are git-ignored and excluded from Vercel uploads (`.vercelignore`). Only the `*.env.example` files are committed.
- Local docker-compose reads the MySQL password from the root `.env` (see `.env.example`).
- Earlier commits contain the old Django `SECRET_KEY` and the local MySQL root password. Production uses a new `DJANGO_SECRET_KEY`. Change the MySQL password wherever it is reused, and consider rewriting history before making the repository public.
