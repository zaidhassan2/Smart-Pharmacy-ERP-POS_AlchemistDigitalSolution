# Limitations and deliberate scope

These are known gaps, not hidden failures. They are listed so operators and
reviewers can decide what to add next.

## Financial reporting

- **No operating-expense ledger.** Rent, salaries and utilities are not recorded,
  so `netProfit` is `null` in `/reports/profit-loss` and the response explains
  why. Gross profit is accurate; net profit is not claimed.
- **Supplier credits are not netted into gross profit.** They are reported
  separately in purchases/P&L, because a supplier return is a purchasing credit,
  not a sales adjustment.
- Reports are based on transaction timestamps (sales/refunds), not cash
  settlement dates. There is no cash-basis or tax-filing report.
- No multi-currency. One currency per deployment (`PKR` by default).
- No accounts-payable ageing, supplier statement reconciliation or payment runs.

## Sales and payments

- POS sales require **full payment** at checkout; partial payments and credit
  sales are rejected by design.
- No card terminal, wallet or bank integration. `Payment` records the method and
  amount; settlement happens outside the system.
- No layaway, quotations, exchanges (return + new sale must be two operations),
  or loyalty/discount schemes beyond a single percentage discount.
- Tax is a single configurable rate with inclusive/exclusive modes; there are no
  per-item tax classes or exemptions.
- No prescription capture, controlled-substance register, insurance claims or
  prior-authorisation workflow.
- Receipts are API data/HTML, not a hardware thermal-printer integration.

## Inventory

- One pharmacy location. No branches, warehouses, inter-branch transfers or
  stock counts/cycle-count workflow.
- Batch expiry status is not automatically flipped to `EXPIRED` by a scheduler;
  sale/report logic always compares `expiry_date` to today, so expired stock is
  never sold even if the stored status is still `ACTIVE`.
- No returns-to-vendor shipment tracking beyond status and debit note.
- No automatic reorder-point purchasing; alerts can create a draft PO, but a
  human submits it.
- No barcode label printing or full barcode scanner workflow beyond barcode
  lookup fields.

## Supplier invoices and AI

- `AI_PROVIDER=none` is the default. Uploads are accepted, but line items must
  be entered manually. OpenAI/Gemini extraction is optional and depends on
  external API availability and quality.
- Extraction results are proposals only. A pharmacist must review, verify and
  explicitly post; AI never changes stock.
- No OCR confidence scoring per field, no duplicate-invoice detection beyond
  supplier/invoice-number checks where implemented, and no three-way matching
  beyond PO line matching when a PO is selected.
- No antivirus/content-disarm scanning. Add a scanner in front of `UPLOAD_DIR`
  for hostile environments.

## Identity and administration

- No email/SMS delivery. Password-reset tokens are stored hashed; in
  non-production (or when `EXPOSE_RESET_TOKEN=true`) the token is returned as
  `devToken` for testing. Production needs an email provider integration.
- No MFA/TOTP, SSO, SCIM or fine-grained per-user permission overrides. Roles
  are fixed to two system roles plus their permission sets.
- No self-service profile editing beyond password change.
- Account lockout is time-based (15 minutes); there is no permanent lock or
  CAPTCHA.

## Operations

- No built-in backup, restore, log shipping or metrics exporter. Use PostgreSQL
  backups and your platform's observability.
- Background alert evaluation runs in-process. Running multiple API replicas
  means multiple timers; the upsert logic is idempotent, but a dedicated worker
  is preferable at scale.
- Idempotency records are pruned periodically; there is no configurable
  retention policy UI.
- Migrations are applied with `prisma migrate deploy`; zero-downtime migration
  choreography is an operational responsibility.
- The service is single-tenant. There is no tenant column or row-level security.

## Frontend

- The existing UI is preserved. API mode is enabled with
  `VITE_API_BASE_URL`; without it the app runs in explicit demo mode using local
  mock data. API errors are surfaced, not silently replaced with mock data.
- In API mode the dashboard, inventory, categories, batches, stock entry,
  purchase orders, POS, sales history, customers, customer returns, supplier
  returns, supplier invoices, alerts, expiry, low stock, reports, users,
  settings and audit logs all use server data. Demo-only charts or values are
  used only when API mode is off.
- The dashboard's daily, weekly and yearly charts are aggregated in the browser
  from the loaded sales pages; the monthly trend comes from the server. This is
  fine for a single pharmacy but would need server-side aggregation for a very
  large sales history.
- Supplier and customer screens list and create records but do not expose the
  backend edit/delete operations. Sales history does not expose sale reversal,
  and purchase orders do not expose cancel/update. Stock adjustments (damage or
  expiry write-offs) have an API but no screen. A self-service “forgot password”
  form is not implemented; password reset is available from user administration.
- The public marketing site remains static frontend content and is not backed by
  the ERP API.
- Automated verification is API-level (Vitest integration tests plus
  `scripts/smoke-e2e.sh`); there is no browser automation suite.
