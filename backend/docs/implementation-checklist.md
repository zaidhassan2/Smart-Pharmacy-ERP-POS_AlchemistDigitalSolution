# Implementation checklist

Requirement-by-requirement status for the MediFlow ERP backend and its frontend
integration. Status values:

- **Done** — implemented, wired and covered by automated tests or a recorded
  end-to-end run.
- **Partial** — the backend capability exists but the UI does not expose it, or
  the implementation has a documented scope limit.
- **Out of scope** — deliberately excluded; see
  [`limitations.md`](limitations.md).

Last verified: 2026-11-25.

## Verification evidence

| Check | Command | Result |
| --- | --- | --- |
| Backend type safety | `cd backend && npm run typecheck` | passes |
| Backend integration tests | `cd backend && npm test` | 45/45 pass against PostgreSQL (`mediflow_test`) |
| OpenAPI generation | `cd backend && npm run openapi:generate` | 85 paths written to `docs/openapi.json` |
| Frontend type safety | `npx tsc --noEmit` | passes |
| Frontend lint | `npx eslint src` | 0 errors, 8 pre-existing `react-refresh` warnings in UI primitives |
| Frontend production build | `npm run build` | passes (Vite/Nitro, `.output`) |
| API smoke test | `backend/scripts/smoke-e2e.sh` | all checks pass (see below) |
| Concurrency (manual) | two simultaneous sales for 7 units from 10 | `201` + `409`, no negative stock |
| Idempotency (manual) | repeat `POST /pos/sales` with same `idempotency-key` | same sale returned, stock deducted once |
| RBAC (manual) | cashier session | `/users`, `/settings`, `/reports/sales` → `403`; `/medicines` → `200` |
| CSRF (manual) | state-changing request without token | `403 CSRF_FAILED` |
| Browser integration | `npm run test:e2e` (Playwright) | 17/17 pass: auth guard, admin & cashier workflows, deep-link protection |

The smoke test (`backend/scripts/smoke-e2e.sh`) signs in as an administrator and
exercises dashboard, reports, POS, customer return (create → approve → refund),
supplier return (create → confirm → credit → settle), alerts, settings, users,
audit, purchase order (create → submit → receive → complete) and supplier invoice
(upload → process → correct lines → verify → post). It creates development data
and is intended for a disposable/dev database.

## Stack and architecture

| Requirement | Status | Notes |
| --- | --- | --- |
| Node + TypeScript backend | Done | Fastify 5, TypeScript strict |
| PostgreSQL + Prisma | Done | Prisma 6.19.3, three committed migrations |
| Zod validation | Done | Every route parses body/query with Zod |
| OpenAPI | Done | `docs/openapi.json`, Swagger UI in development |
| Vitest integration tests | Done | Real PostgreSQL, 45 tests |
| Separate `backend/` service | Done | The Lovable-hosted frontend stays static and calls the API |
| No `localStorage` as primary store | Done | Server database is authoritative in API mode |
| No mock data in normal flows | Done | Demo mode is explicit and only when `VITE_API_BASE_URL` is unset |

## Data model

| Requirement | Status | Notes |
| --- | --- | --- |
| Users, roles, permissions, sessions, reset tokens | Done | Hashed session and reset tokens, role/permission joins |
| Pharmacy settings | Done | Singleton row; tax, expiry window, low-stock threshold, alert toggles |
| Categories, medicines, batches, stock movements | Done | Batch expiry status derived from date; movements append-only |
| Suppliers | Done | CRUD (delete deactivates) |
| Purchase orders, receipts | Done | Ordered/partial/received/completed lifecycle |
| Supplier invoices and extraction jobs | Done | Upload, job record, manual or AI extraction, verify, post |
| Customers, sales, sale items, allocations, payments | Done | Allocation per batch, full-payment POS |
| Customer returns, quarantine, refunds | Done | Quarantine batches, inspection, disposition, refund |
| Supplier returns and debit notes | Done | Confirm deducts stock, credit/settle lifecycle |
| Alerts, preferences, events | Done | Deduplicated upsert by type/entity; preferences table |
| Audit logs | Done | Append-only; sensitive fields redacted |

## Authentication and security

| Requirement | Status | Notes |
| --- | --- | --- |
| Argon2id password hashing | Done | Policy: 12+ chars, upper/lower/digit/symbol |
| HttpOnly session cookies | Done | Opaque token; only a hash is stored in the database |
| CSRF protection | Done | Double-submit cookie + `x-csrf-token` header on mutations |
| Rate limiting | Done | Global plus tighter login limits |
| Account lockout | Done | 15-minute time-based lock after repeated failures |
| Generic authentication errors | Done | Login does not reveal whether the account exists |
| Server-side authorization on every endpoint | Done | Default-deny global hook; `requirePermission` per route |
| Correct 401/403 semantics | Done | Unauthenticated vs forbidden |
| Secrets kept out of browser code | Done | AI keys and database URL are server-only |
| File upload signature validation | Done | Magic-byte check; files stored under private `UPLOAD_DIR` |
| Audit trail not editable | Done | No update/delete routes; redaction on write |
| Password reset tokens | Done | Hashed, single-use, expiring; self-service forgot/reset UI; email delivery out of scope |

## Inventory and FEFO

| Requirement | Status | Notes |
| --- | --- | --- |
| FEFO allocation | Done | Earliest expiry first, sorted deterministically |
| Row locking | Done | `SELECT … FOR UPDATE` on candidate batches |
| No expired/quarantined stock sold | Done | `expiry_date > today` and saleable status only |
| No negative stock | Done | Conditional updates and transactions; concurrency test |
| Expiry status handling | Done | A batch expiring today is treated as expired |
| Manual goods inward | Done | `POST /inventory/manual-entry` with optional new medicine |
| Stock adjustments | Done | `POST /inventory/adjustments` supports generic in/out, DAMAGE, EXPIRY and COUNT kinds; dedicated admin UI with reason, previous→resulting quantities and movement records |
| Batch list and expiry views | Done | Live data; read-only |
| Low-stock and expiry reports | Done | Server endpoints and live UI panels |

## Sales and POS

| Requirement | Status | Notes |
| --- | --- | --- |
| Server-side pricing and totals | Done | Client sends medicine + quantity only |
| FEFO sale with allocations | Done | Sale, items, allocations, movements in one transaction |
| Server-side invoice numbering | Done | Sequential per year (`INV-YYYY-NNNNNN`) |
| Idempotency keys | Done | Unique key per user; replay returns the original sale |
| Full payment at checkout | Done | Partial payments rejected by design |
| Receipt data | Done | `GET /sales/:id/receipt` |
| Sale reversal | Done | Requires a reason, confirmation dialog, audit entry, stock restored via reversal movements, duplicate reversal rejected (409) |
| Sales history | Done | Live list in API mode |

## Procurement

| Requirement | Status | Notes |
| --- | --- | --- |
| Supplier CRUD | Done | UI lists, creates, edits, deactivates (non-destructive) and shows details with purchase/return/invoice/batch history |
| Purchase order create/submit | Done | UI creates and submits in one step |
| Goods receipt | Done | Creates batches and stock movements |
| PO completion | Done | Explicit complete endpoint and UI action |
| PO cancel/update | Done | Draft editing (supplier, dates, notes, lines) and cancellation for orders without receipts; status timeline in detail view |
| Supplier invoices | Done | Upload, process, edit lines, verify, post to stock |
| AI extraction | Done | Provider abstraction (`none`/`openai`/`gemini`); manual fallback |
| AI never posts stock | Done | Posting is always a separate pharmacist action |

## Returns

| Requirement | Status | Notes |
| --- | --- | --- |
| Customer return creation | Done | Validates remaining returnable quantity |
| Quarantine on return | Done | Creates `QUARANTINED` batch linked to the source batch |
| Pharmacist inspection | Done | Approve/reject with per-line disposition |
| Resale only if unexpired | Done | Approval flips to `ACTIVE` only when still in date |
| Refund | Done | Full return value; unit price from `lineTotal / quantity` |
| Supplier return creation | Done | Real batch and supplier selection |
| Stock deduction and debit note | Done | Confirm deducts; credit/settle lifecycle |
| Supplier return UI | Done | Status-aware confirm/credit/settle actions |

## Alerts and reporting

| Requirement | Status | Notes |
| --- | --- | --- |
| Alert deduplication | Done | Upsert keyed by type/entity |
| Background evaluation | Done | In-process interval; also on-demand endpoint |
| Acknowledge/resolve | Done | API and UI |
| Alert preferences | Done | Stored server-side; no settings UI for every toggle |
| Sales report | Done | Gross, discounts, tax, refunds, net, COGS, gross profit |
| Purchases report | Done | Receipts, supplier credits, open orders |
| Profit and loss | Done | Gross profit and operating profit (gross − recorded operating expenses); `netProfit` stays `null` — taxes/interest untracked |
| Inventory valuation and expiry | Done | Batch-level valuation; expiry includes expired batches |
| CSV export | Done | Server-generated CSV for reports |
| Dashboard overview | Done | Live KPIs, trends, category mix, top medicines, movements, expiry |

## Frontend integration

All views keep the existing MediFlow layout and design tokens. In API mode the
following screens use server data and operations:

| Screen | Status | Integration |
| --- | --- | --- |
| Dashboard | Done | `GET /dashboard/overview`, live panels; daily/weekly/yearly charts aggregate loaded sales, monthly uses server trend |
| Inventory | Done | List, add, edit, delete medicines |
| Categories | Done | List, add, edit, delete |
| Batches / expiry / low stock | Done | Live read-only data with links to stock entry and purchasing |
| Manual stock entry | Done | `POST /inventory/manual-entry` |
| Stock adjustments | Done | Damage/expiry write-offs and physical count corrections with reason and movement records |
| Purchase orders | Done | List, create (submit or draft), edit draft, cancel, receive, complete, status timeline |
| Suppliers | Done | List, create, edit, deactivate, details + purchase history |
| POS | Done | Server quote/sale; server-authoritative totals and receipt |
| Sales history | Done | Live list; authorized reversal with reason + confirmation for admins |
| Customers | Done | List, create, edit, details + sales/return history |
| Customer returns | Done | Create, inspect (approve/reject), refund |
| Supplier returns | Done | Create, confirm, credit, settle |
| AI invoice upload | Done | Upload, process, edit lines, verify, post |
| Alerts center | Done | List, acknowledge, resolve, evaluate |
| Reports | Done | Sales, purchases, P&L and inventory with date range and CSV |
| Users | Done | List, create, update, deactivate/reactivate, reset password, unlock |
| Settings | Done | Read and update |
| Operating expenses | Done | Categories, records, filters, summary; feeds P&L operating profit |
| Password reset | Done | Forgot/reset forms; token never exposed in production |
| Audit logs | Done | Live read-only list |

API mode is enabled with `VITE_API_BASE_URL`. Without it the app runs in explicit
demo mode with mock data; API failures are surfaced and never silently replaced
with mocks.

## Authentication boundary (frontend)

- In API mode the ERP shell is never rendered without a valid session.
  Every landing-page CTA and `#app/...` deep link opens the login modal
  instead of the dashboard; expired sessions (401) return the user to the
  public page with the login modal open. Verified by Playwright.

## Not implemented or partial

These are the remaining gaps, stated explicitly:

1. **Password-reset email delivery** — forgot/reset UI and hashed expiring
   tokens exist; there is no SMTP/provider integration, so in production the
   reset link must be delivered by an email service (currently logged
   server-side in non-production only).
2. **Browser-automated E2E coverage** — Playwright covers auth guard, admin
   navigation/workflows and cashier restrictions; it does not yet drive a
   full POS sale or invoice upload end-to-end.
3. **Public marketing site** — static frontend content, intentionally not
   backed by the ERP API.
4. **Financial scope** — operating expenses are tracked and feed operating
   profit, but taxes, interest, depreciation and non-operating items are not,
   so `netProfit` remains `null`. Supplier credits are shown separately from
   gross profit.
5. **Operations scope** — single pharmacy, single currency, in-process alert
   timer, no MFA/SSO, no email/SMS delivery. See
   [`limitations.md`](limitations.md).
