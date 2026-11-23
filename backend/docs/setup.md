# Setup

## Prerequisites

- Node.js 20 or newer
- PostgreSQL 16 (local service or Docker)
- npm

## 1. PostgreSQL

Using Docker only for the database:

```bash
docker run -d --name mediflow-pg \
  -e POSTGRES_USER=mediflow \
  -e POSTGRES_PASSWORD=mediflow \
  -e POSTGRES_DB=mediflow \
  -p 55432:5432 postgres:16-alpine
```

Create a separate test database:

```bash
docker exec mediflow-pg createdb -U mediflow mediflow_test
```

Or start the full stack with `docker compose -f backend/docker-compose.yml up --build`.

## 2. Environment

```bash
cd backend
cp .env.example .env
```

Required values:

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | `postgresql://mediflow:mediflow@localhost:55432/mediflow?schema=public` |
| `CORS_ORIGINS` | Comma-separated browser origins, e.g. `http://localhost:8080` |
| `SESSION_COOKIE_NAME` / `CSRF_COOKIE_NAME` | Cookie names |
| `SESSION_TTL_HOURS` | Session lifetime, default 12 |
| `COOKIE_SECURE` | `true` behind HTTPS; `false` only for local HTTP |
| `COOKIE_SAME_SITE` | `lax` for same-site frontends; `none` requires `COOKIE_SECURE=true` |
| `PUBLIC_BACKEND_URL` / `FRONTEND_URL` | Used in password-reset links |
| `ADMIN_EMAIL` / `ADMIN_NAME` / `ADMIN_PASSWORD` | Used by `npm run provision:admin` and the seed |
| `SEED_DEMO_DATA` | `true` only for demo environments |
| `UPLOAD_DIR` | Private directory for supplier invoice files |
| `AI_PROVIDER` | `none`, `openai` or `gemini` |
| `AI_API_KEY` | Server-side only; never exposed to the browser |
| `ALERT_JOB_INTERVAL_MINUTES` | Background alert interval; `0` disables |

Generate a strong administrator password: at least 12 characters with upper and
lower case, a digit and a symbol. Do not commit `.env`.

## 3. Install, migrate, seed

```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run provision:admin
```

`db:seed` is idempotent: it upserts permissions, the two system roles
(`ADMIN_PHARMACIST`, `CASHIER`) and singleton settings. With
`SEED_DEMO_DATA=true` it also creates demo categories, suppliers, medicines,
batches and customers, plus a demo cashier when `SEED_DEMO_CASHIER_*` are set.

`provision:admin` creates or updates the administrator from `ADMIN_*` variables
and unlocks the account. It refuses a password that fails the policy.

## 4. Run

```bash
npm run dev       # tsx watch, http://127.0.0.1:4000
# or
npm run build && npm start
```

Check:

```bash
curl http://127.0.0.1:4000/health
```

## 5. Connect the frontend

In the repository root, create `.env.local` (or set the variable in the hosting
environment):

```bash
VITE_API_BASE_URL=http://localhost:4000/api/v1
```

Restart the Vite dev server. With this variable unset, the UI runs in explicit
demo mode with local mock data; it never silently falls back after an API error.
CORS on the backend must include the frontend origin.

## 6. Tests

Tests use `mediflow_test`, apply committed migrations, truncate business tables
between suites and seed roles/settings. They never touch the development
database.

```bash
npm test
npm run typecheck
```

`vitest.config.ts` sets `DATABASE_URL` to the test database and disables rate
limiting, background alerts and docs. To point at a different test server,
update `tests/test-env.ts`.

## 7. OpenAPI

```bash
npm run openapi:generate   # writes docs/openapi.json
```

In development the interactive UI is at `/docs`; it is disabled when
`NODE_ENV=production` unless `enableDocs` is explicitly enabled.

## 8. End-to-end smoke test

With the API running and seeded, exercise every major workflow from the shell:

```bash
API_BASE_URL=http://127.0.0.1:4000/api/v1 \
ADMIN_EMAIL=admin@mediflow.local \
ADMIN_PASSWORD='MediFlow!Dev2026' \
./scripts/smoke-e2e.sh
```

It requires `curl` and `jq`, prints `PASS`/`FAIL` per check and exits non-zero on
failure. It creates sales, returns, purchase orders and a temporary cashier, so
run it against a development database, not production.

## Production checklist

- `NODE_ENV=production`, `COOKIE_SECURE=true`, HTTPS termination in front of the API.
- Restrict `CORS_ORIGINS` to the deployed frontend origin(s).
- Use a dedicated PostgreSQL role with only the privileges Prisma needs.
- Keep `UPLOAD_DIR` on private storage; never serve it as a static directory.
- Rotate `AI_API_KEY`; leave `AI_PROVIDER=none` if extraction is manual.
- Run migrations as a deploy step, not on every container start, if you run
  multiple API replicas.
- Back up PostgreSQL and the upload directory together.
- Run `npm test` and `npm run typecheck` in CI.
