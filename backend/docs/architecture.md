# Architecture

## Runtime shape

```
Browser (React + TanStack Start, existing MediFlow UI)
        │  fetch, credentials: "include", X-CSRF-Token
        ▼
Fastify API  ── /api/v1/*
  ├─ security hooks (origin check, session, CSRF)
  ├─ Zod schemas + permission checks
  ├─ domain services (FEFO, inventory, alerts, analytics, AI extraction)
  └─ Prisma
        ▼
PostgreSQL 16
```

The front end is deployed independently (Lovable/Cloudflare). Prisma and
PostgreSQL cannot run in that environment, so the backend is a separate Node
service. The UI calls it through `src/lib/api-client.ts`; when no API URL is
configured the app stays in explicit demo mode.

## Directory layout

```
backend/
  prisma/
    schema.prisma            full data model
    migrations/              committed SQL migrations
    seed.ts                  idempotent core seed + optional demo data
  scripts/                   provision-admin, evaluate-alerts, openapi
  src/
    app.ts                   Fastify factory, plugins, hooks, error handling
    server.ts                process entry point, graceful shutdown, alert timer
    auth/                    permissions, password hashing, sessions, CSRF
    lib/                     env, prisma, money, dates, errors, audit, pagination, csv
    plugins/                 auth type augmentation
    modules/                 route modules by domain
    services/                inventory, batch, idempotency, alerts, analytics, AI, storage
    presenters/              Prisma -> frontend DTO mapping
  tests/                     Vitest integration suites + helpers
  docs/                      architecture, API, security, limitations, OpenAPI
```

## Modules

| Module | Responsibility |
| --- | --- |
| `auth` | Login/logout/refresh/me, password change/reset, lockout, session rotation |
| `catalogue` | Categories, medicines, batches, movements, inventory views |
| `inventory` | Manual batch entry, adjustments, valuation, low stock, expiry |
| `suppliers` | Supplier CRUD and purchase history |
| `purchase-orders` | Draft/submit/order, partial receipts, completion, cancellation |
| `invoices` | Upload, AI/manual extraction, review, verify, post stock atomically |
| `sales` | POS catalogue/quote, FEFO sale, receipts, reversal |
| `customers` | Customer CRUD and purchase history |
| `customer-returns` | Eligibility, quarantine, pharmacist inspection, refunds |
| `supplier-returns` | Draft/confirm returns, stock deduction, debit notes, credit settlement |
| `alerts` | Deduplicated low-stock/expiry alerts, preferences, PO creation |
| `dashboard` | Executive overview, sales/inventory widgets, recent activity |
| `reports` | Sales, purchases, P&L, inventory, expiry, stock movements, CSV |
| `users` | User management, role assignment, unlock, password reset |
| `settings` | Pharmacy, tax, invoice and alert settings |
| `audit` | Append-only audit search and detail |

## Request lifecycle

1. `onRequest`: assign correlation id, reject mutations from disallowed origins.
2. `preHandler` (default deny): load the session by hashed cookie token, reject
   missing/expired sessions with `401`, verify `X-CSRF-Token` for mutations with
   `403` on mismatch. Public routes opt out via `config.public`; login and
   password-reset routes also set `config.skipCsrf`.
3. Route handler: parse input with Zod, call `requirePermission`, execute
   domain logic (often inside a transaction), write audit entries.
4. Error handler: map domain errors, Prisma errors, validation and rate limits
   to a stable `{ success, error: { code, message }, correlationId }` envelope.

## Data model

All identifiers are Prisma `String` mapped to PostgreSQL `text`. Money is
`Decimal(12,2)` (`NUMERIC`); quantities are integers. Key entities:

- Identity: `User`, `Role`, `Permission`, `RolePermission`, `Session`,
  `PasswordResetToken`
- Settings: `PharmacySetting`, `InvoiceSetting`, `TaxSetting`, `AlertSetting`
- Catalogue: `Category`, `Medicine`, `MedicineBatch`
- Inventory: `StockMovement` (append-only ledger)
- Procurement: `Supplier`, `PurchaseOrder`, `PurchaseOrderItem`,
  `PurchaseOrderReceipt`, `PurchaseOrderReceiptItem`, `SupplierInvoice`,
  `SupplierInvoiceItem`, `InvoiceProcessingJob`
- Sales: `Customer`, `Sale`, `SaleItem`, `SaleBatchAllocation`, `Payment`
- Returns: `CustomerReturn`, `CustomerReturnItem`,
  `CustomerReturnBatchAllocation`, `Refund`, `SupplierReturn`,
  `SupplierReturnItem`, `DebitNote`
- Operations: `Alert`, `AlertEvent`, `AlertPreference`, `AuditLog`,
  `IdempotencyKey`

Batch lifecycle: `ACTIVE -> DEPLETED`, `ACTIVE -> QUARANTINED -> ACTIVE`
(inspection), `ACTIVE/QUARANTINED -> EXPIRED`, `ACTIVE -> DAMAGED`. Returned
stock always lands in a new `QUARANTINED` batch with `sourceBatchId` pointing at
the original batch; approval flips it to `ACTIVE` only when unexpired.

## Stock invariants

- Every quantity change writes a `StockMovement` in the same transaction.
- FEFO candidates are selected with `status = 'ACTIVE'`, `current_qty > 0` and
  `expiry_date > today` (pharmacy timezone), ordered by expiry then creation,
  and locked with `SELECT ... FOR UPDATE`.
- Stock cannot go negative: allocation and adjustment paths re-check the locked
  quantity and return `409 INSUFFICIENT_STOCK`.
- Sale totals, allocations and movements are committed atomically.

## Money and reporting definitions

- Gross sales: sum of sale `grand_total` for non-reversed sales in the range.
- Refunds: approved/refunded customer return totals in the range.
- Net sales: gross sales − refunds.
- COGS: sold allocation cost − cost of approved/refunded returned units.
- Gross profit: net sales − COGS.
- Operating expenses are not tracked, so `netProfit` is `null` with an explicit
  note; supplier return credits are reported separately and not netted into
  gross profit.

## Background work

`server.ts` runs an alert evaluation loop (`ALERT_JOB_INTERVAL_MINUTES`, 0
disables) and periodically clears expired idempotency keys. Alert evaluation is
also exposed as `POST /alerts/evaluate` and `npm run alerts:evaluate`.

## Failure behaviour

- Domain failures are typed (`VALIDATION_ERROR`, `UNAUTHENTICATED`,
  `FORBIDDEN`, `NOT_FOUND`, `INVALID_STATE`, `INSUFFICIENT_STOCK`,
  `DUPLICATE`, `RATE_LIMITED`).
- Transactions roll back on any thrown error, including audit failures.
- Unexpected errors return `500` with a correlation id; internals are hidden in
  production.
