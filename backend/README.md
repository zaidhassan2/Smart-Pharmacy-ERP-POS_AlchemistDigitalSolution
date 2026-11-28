# MediFlow ERP backend

Production-oriented backend for the MediFlow pharmacy ERP: PostgreSQL + Prisma,
Fastify, Zod validation, session authentication with CSRF protection, FEFO point
of sale, procurement, returns, alerts, reporting, audit trail, AI-assisted
invoice extraction, a GS1 medicine-scanner module, and automated tests.

The existing React front end remains the UI. It talks to this service through a
central API client when `VITE_API_BASE_URL` is configured; see
[`docs/api.md`](docs/api.md) and the root README.

## Highlights

- **Server-authoritative money and stock.** Prices, discounts, tax, invoice
  numbers, FEFO allocations and stock mutations are calculated and enforced on
  the server. The browser never decides what stock leaves the shelf.
- **FEFO with row locking.** Sales lock candidate batches (`FOR UPDATE`), skip
  expired/quarantined stock, allocate earliest expiry first and can never take a
  batch negative. Concurrent checkouts are serialised.
- **Returns workflow.** Customer returns create quarantine batches, require
  pharmacist inspection, and only release unexpired stock back to saleable
  inventory. Supplier returns deduct stock and issue debit notes.
- **Real authentication.** Argon2id password hashes, database-backed sessions,
  HttpOnly cookies, double-submit CSRF, login lockout, rate limiting and
  permission checks on every route.
- **Auditability.** Mutating operations write audit entries with redacted
  sensitive fields. Audit records are append-only.
- **AI invoice extraction.** Optional vision-LLM adapters (OpenAI, Gemini)
  behind `AI_PROVIDER`/`AI_API_KEY`; invoices always land in a manual review
  step before stock is posted.
- **Medicine scanner.** GS1 element-string parser (AI 01/10/11/13/15/17/21,
  FNC1, Digital Link), internal-then-external product lookup with caching and
  rate limits, transactional confirm through the stock-movement service, and
  a `ScanEvent` history/audit trail. Admin-only via `inventory.scan`.
- **Multi-identifier products.** `MedicineIdentifier` aliases let one product
  carry several verified codes (inner carton, case label, alternate EAN).
- **Tests.** 86 Vitest integration tests cover authentication, RBAC, FEFO,
  purchase orders, invoices, returns, finance reporting, barcode parsing and
  scanner flows against a real PostgreSQL database.

## Quick start

Requirements: Node.js 20+, PostgreSQL 16 (or Docker).

```bash
cd backend
cp .env.example .env          # set DATABASE_URL, ADMIN_PASSWORD and secrets
npm install
npx prisma migrate deploy
npm run db:seed               # roles, permissions, settings; demo data only when enabled
npm run provision:admin       # creates/updates the initial administrator
npm run dev                   # http://127.0.0.1:4000
```

Or run the whole stack with Docker:

```bash
cd backend
cp .env.example .env          # set ADMIN_PASSWORD (>= 12 chars, mixed case, digit, symbol)
docker compose up --build
```

Health check: `GET http://127.0.0.1:4000/health`.
Interactive OpenAPI docs (development only): `http://127.0.0.1:4000/docs`.
Generated specification: [`docs/openapi.json`](docs/openapi.json).

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Watch-mode API server |
| `npm run build` / `npm start` | Compile TypeScript and run the compiled server |
| `npm run typecheck` | TypeScript with no emit |
| `npm test` | Full integration test suite (uses `mediflow_test`) |
| `npm run db:migrate` | Apply committed migrations (`prisma migrate deploy`) |
| `npm run db:seed` | Idempotent roles/permissions/settings seed |
| `npm run db:seed:demo` | Also seed demo catalogue and a demo cashier |
| `npm run provision:admin` | Create/update the administrator from `ADMIN_*` env vars |
| `npm run alerts:evaluate` | Evaluate and upsert alerts once |
| `npm run openapi:generate` | Regenerate `docs/openapi.json` |
| `scripts/smoke-e2e.sh` | API-level end-to-end smoke test against a running dev server |

The smoke test signs in and exercises every major workflow. It needs `curl` and
`jq`, and it creates development data, so point it at a disposable database:

```bash
API_BASE_URL=http://127.0.0.1:4000/api/v1 \
ADMIN_EMAIL=admin@mediflow.local \
ADMIN_PASSWORD='MediFlow!Dev2026' \
./scripts/smoke-e2e.sh
```

## Documentation

- [`docs/architecture.md`](docs/architecture.md) — module layout, data model and request lifecycle
- [`docs/setup.md`](docs/setup.md) — local and Docker setup, migrations, seeding, tests
- [`docs/api.md`](docs/api.md) — authentication, conventions and endpoint catalogue
- [`docs/security.md`](docs/security.md) — threat model and implemented controls
- [`docs/limitations.md`](docs/limitations.md) — deliberate scope limits and known gaps
- [`docs/implementation-checklist.md`](docs/implementation-checklist.md) — requirement-by-requirement status
