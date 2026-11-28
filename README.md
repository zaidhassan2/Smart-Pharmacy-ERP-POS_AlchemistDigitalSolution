# MediFlow ERP — Smart Pharmacy Management & POS

A production-grade, full-stack pharmacy management system for community
drugstores, hospital dispensaries, and retail pharmacy chains. It covers
category-organized inventory with batch & expiry tracking, purchase-order
procurement with AI-assisted supplier bill reconciliation, dual manual/AI
stock entry, FEFO-enforced point-of-sale billing, customer & supplier returns,
configurable low-stock and expiry alerts, and executive financial reporting —
all behind role-based access control with a complete audit trail.

> **Extra feature:** a **Medicine Scanner** module (barcode/GS1 DataMatrix
> camera scanning with smart inventory pre-fill) is included beyond the core
> spec — see [Medicine Scanner](#medicine-scanner-extra-feature).

## Demo Credential
```
Admin mail: admin@gmail.com
Password: admin@PASSWORD@123

```


## Feature Overview

| Module | What it does |
| --- | --- |
| **Authentication & RBAC** | Session-cookie auth (Argon2id, HttpOnly, CSRF double-submit), login lockout, rate limiting. Two roles: **Admin/Pharmacist** (full access) and **Cashier** (POS, customers, returns, stock lookup only). |
| **Categories & Inventory** | Dedicated category management (Tablets, Capsules, Syrups, Injections, …) with per-category filtering. Medicines carry generic formula, manufacturer, barcode/GTIN, strength, active ingredient, and per-medicine expiry-alert override. |
| **Batch & Expiry Engine** | Every medicine holds multiple batches with distinct batch number, mfg/expiry dates, purchase price and MRP. FEFO allocation, quarantine for expired/returned stock, stock valuation at cost vs. retail. |
| **Dual Stock Entry** | **Manual** form-based inward entry and **AI Vision** supplier-invoice upload (OpenAI Vision or Google Gemini, server-side only). Extracted fields land in an editable verification table — nothing is trusted blindly. |
| **Purchase Orders & AI Reconciliation** | Create POs per supplier, track Ordered → Partially Received → Received. Verified invoice items auto-match open POs and update received quantities atomically. |
| **Customer Returns** | Look up a POS invoice, select returned items (quantity-validated), quarantine → pharmacist inspection → restock to the original batch, with refund receipt. |
| **Supplier Returns** | Return expired/near-expiry/damaged batches to distributors — stock deducted, debit note issued, credit settlement tracked. |
| **Alerts Center** | Live grouping of **Expired** (blocked from sale), **Expiring Soon**, and **Low Stock**, driven by configurable global + per-medicine thresholds, with one-click "Add to Purchase Order". |
| **FEFO POS Billing** | Fast counter terminal: search by name/generic/category, automatic earliest-expiry batch selection, expired-stock blocking, discounts, tax, and printable **80mm thermal / A4 receipts**. |
| **Reports & Dashboard** | Daily/monthly revenue, COGS, gross profit, net profit after returns, stock valuation, pending PO counts, cashier performance, P&L. |
| **Audit Trail** | Append-only audit log on every mutation (logins, stock movements, returns, settings, scanner confirmations) with redacted sensitive fields. |

## Medicine Scanner (extra feature)

An admin-only module under **Inventory → Medicine Scanner** that turns medicine
packaging into inventory entries:

- **Camera scanning** via ZXing — GS1 DataMatrix, DataMatrix, QR Code, GS1 QR,
  EAN-8/13, UPC-A/E, Code 128, GS1-128. Auto-detection, multi-symbol picker,
  camera switching, torch & continuous autofocus where supported.
- **GS1 parsing** — AIs 01 (GTIN), 10 (batch), 11/13/15/17 (dates), 21 (serial),
  FNC1 separators, parentheses notation, GTIN check digits, GS1 Digital Link
  QR payloads, `]d2`-style symbology prefixes.
- **Smart identification** — internal DB match (GTIN, barcode, aliases) →
  rate-limited external lookup (Open Food/Beauty Facts, server-side adapters) →
  manual completion. Nothing is fabricated; every field shows its provenance
  (`auto` / `ocr` / manual).
- **Image recovery & OCR** — upload pipeline retries decoding across
  grayscale/contrast/Otsu-threshold/rotation/upscale variants; Tesseract OCR
  fallback extracts GTIN/name/batch/dates/MRP when decoding fails, always
  marked unverified.
- **Safe stock entry** — review-then-confirm only; new medicine + batch or
  batch-on-existing created transactionally through the existing stock
  movement service. Duplicate products/batches rejected; multi-identifier
  alias table supports inner-carton/case codes per product.
- **Traceability** — every scan is recorded in `ScanEvent` history (payload,
  format, GTIN, source, result) plus the standard audit log.

## Architecture

```
┌──────────────────────────┐         ┌──────────────────────────────┐
│  React + TypeScript SPA  │  HTTPS  │  Fastify 5 API (Vercel)      │
│  Vite · Tailwind · shadcn│ ──────▶ │  /api/v1 · Zod · Prisma 6    │
│  TanStack Router         │ ◀────── │  Sessions · RBAC · CSRF      │
└──────────────────────────┘         └──────────────┬───────────────┘
                                                    │ Prisma
                                          ┌─────────▼─────────┐
                                          │ Neon PostgreSQL  │
                                          └───────────────────┘
```

- **Backend** (`backend/`): modular Fastify routes under `src/modules/*`
  (auth, catalogue, inventory, purchase-orders, invoices, sales/POS,
  customer-returns, supplier-returns, alerts, reports, expenses, users,
  settings, audit, scanner), shared services (`batch.service`,
  `ai/provider`, scanner `gs1` parser & lookup), Prisma schema + migrations,
  Vitest integration suite.
- **Frontend** (`src/`): ERP shell with permission-aware navigation, per-module
  views, central API client with CSRF handling, landing page.
- **External services (server-side only):** OpenAI Vision / Gemini for invoice
  extraction; Open Food/Beauty Facts for scanner product lookup. No API keys in
  browser code.

## Tech Stack

React 19 · TypeScript · Vite · TanStack Router/Query · Tailwind CSS v4 ·
shadcn/ui · lucide-react · **ZXing** (`@zxing/browser`, `@zxing/library`) ·
**Tesseract.js** (OCR) · Fastify 5 · Prisma 6 · PostgreSQL (Neon) · Zod ·
Argon2id · Vitest · Playwright · Vercel

## Quick Start (local)

Requirements: Node.js 20+, PostgreSQL 16 (or Docker).

```bash
# Backend
cd backend
cp .env.example .env          # set DATABASE_URL, ADMIN_PASSWORD, secrets
npm install
npx prisma migrate deploy
npm run db:seed               # roles, permissions, settings (demo data opt-in)
npm run provision:admin
npm run dev                   # http://127.0.0.1:4000

# Frontend (new terminal)
cd ..
npm install
npm run dev                   # http://localhost:8080
```

Or run the whole backend stack with Docker: `cd backend && docker compose up --build`.

Health check: `GET http://127.0.0.1:4000/health` · API docs (dev): `/docs`.

## Production Deployment

- **Frontend**: Vercel project `smart-pharmacy-erp-pos-alchemist-digital-solution`
  (repo-root build).
- **Backend**: Vercel project `backend` — Root Directory = `backend`,
  deploys `api/index.ts`, applies `backend/vercel.json` rewrites.
- **Database**: Neon PostgreSQL — apply migrations with
  `npx prisma migrate deploy` (uses `DATABASE_URL`/`DIRECT_URL`).
- **Required env vars (backend, production):**
  `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, `CSRF_SECRET`,
  `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS` (frontend origin),
  `UPLOAD_DIR=/tmp/mediflow-uploads`, `MAX_UPLOAD_BYTES=4194304`.
- **Optional AI invoice extraction:** `AI_PROVIDER=gemini` (or `openai`),
  `AI_API_KEY=…`, `AI_MODEL=…`. Without these the invoice module runs in
  manual-entry mode — everything else works unchanged.
- `SEED_DEMO_DATA=false` keeps production free of demo records.

## Testing

```bash
cd backend && npm test        # 86 integration tests (real PostgreSQL)
cd .. && npx vitest run       # frontend unit tests
npx tsc --noEmit              # typecheck (both projects)
npm run build                 # production frontend build
npx playwright test           # E2E (e2e/)
```

Coverage includes: authentication & lockout, RBAC (cashier denials), FEFO
allocation & concurrency, purchase-order receiving & idempotency, invoice
processing & PO reconciliation, customer/supplier returns, finance reports,
expiry/low-stock alerts, expenses, the GS1 barcode parser (25 cases), and the
scanner API (16 cases: authorization, lookup, rate limits, confirm,
identifiers, history).

## Project Layout

```
├── src/                  # React frontend
│   ├── components/erp/   # ERP shell, views (POS, inventory, scanner, …)
│   ├── components/landing/  # Public landing page
│   └── lib/              # API client/endpoints, barcode image/OCR helpers
├── backend/
│   ├── src/modules/      # Route modules (auth, inventory, scanner, …)
│   ├── src/services/     # batch/stock service, AI provider
│   ├── prisma/           # schema + migrations
│   └── tests/            # Vitest integration suite
├── e2e/                  # Playwright E2E specs
└── docs/                 # API docs (backend/docs)
```

## License

Proprietary — MediFlow ERP.

## Author
Zaid Hassan
https://zaidhassan.me
