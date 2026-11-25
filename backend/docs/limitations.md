# Limitations and deliberate scope

These are known gaps, not hidden failures. They are listed so operators and
reviewers can decide what to add next.

## Financial reporting

- **Operating expenses are tracked, but the profit waterfall stops at operating
  profit.** `/expenses` records categorized operating costs (amount, date,
  description, payment method, creator, audit history) and
  `/reports/profit-loss` reports `operatingProfit = grossProfit − expenses`.
  `netProfit` remains `null` because taxes, interest, depreciation and
  non-operating items are not tracked — the response says so explicitly.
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

- One pharmacy location. No branches, warehouses or inter-branch transfers.
  Physical-count corrections exist (`kind: COUNT` adjustments compare counted
  vs system quantity and post a movement), but there is no scheduled
  cycle-count workflow.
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

- No email/SMS delivery. Password-reset tokens are stored hashed, single-use
  and expiring; the forgot/reset UI exists, but production needs an email
  provider to deliver the link (in non-production, or when
  `EXPOSE_RESET_TOKEN=true`, the token is returned as `devToken` for testing).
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
- In API mode the ERP is unreachable without a valid session: every landing
  CTA and `#app/...` deep link opens the login modal, and 401 responses return
  the user to the public page. Dashboard, inventory, categories, batches,
  stock entry, stock adjustments, purchase orders, suppliers, POS, sales
  history (with authorized reversal), customers, customer returns, supplier
  returns, supplier invoices, alerts, expiry, low stock, reports, operating
  expenses, users, settings and audit logs all use server data. Demo-only
  charts or values are used only when API mode is off.
- The dashboard's daily, weekly and yearly charts are aggregated in the browser
  from the loaded sales pages; the monthly trend comes from the server. This is
  fine for a single pharmacy but would need server-side aggregation for a very
  large sales history.
- Supplier screens support edit and deactivate plus a details view with
  purchase/return/invoice/batch history; customer screens support edit and a
  details view with sales and return history. Sales history exposes an
  authorized reversal flow (reason required, confirmation, audit trail).
  Purchase orders support draft editing and cancellation. Stock adjustments
  (damage, expiry, physical count) have a dedicated admin screen. Forgot and
  reset password forms exist; delivery still needs an email provider.
- The public marketing site remains static frontend content and is not backed by
  the ERP API.
- Automated verification includes Vitest integration tests (45),
  `scripts/smoke-e2e.sh`, and a Playwright suite (`npm run test:e2e`) covering
  the auth guard, admin navigation/workflows and cashier restrictions. The
  browser suite does not yet drive a full POS sale or invoice upload.
