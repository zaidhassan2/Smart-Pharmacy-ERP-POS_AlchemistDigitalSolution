# Security

This document describes the controls actually implemented in the backend and the
assumptions behind them.

## Authentication

- Passwords are hashed with **Argon2id** (`m=19456 KiB`, `t=2`, `p=1`) and never
  logged or returned.
- Password policy: minimum 12 characters, at least one lowercase, uppercase,
  digit and symbol; maximum 200 characters.
- Sessions are opaque 256-bit tokens. Only a SHA-256 hash is stored in
  `user_sessions`; the raw token lives solely in an **HttpOnly** cookie.
- Session records expire after `SESSION_TTL_HOURS` (default 12) and can be
  revoked individually or for all of a user's devices.
- `POST /auth/refresh` rotates the session token; password changes and resets
  revoke all other sessions.
- Five failed logins lock the account for 15 minutes. Login failures always
  return the same generic message and status, whether the account is unknown,
  disabled, locked or the password is wrong.
- Session resolution rejects revoked, expired, disabled-user and locked-user
  sessions on every request.

## CSRF and origin checks

- Session cookie is `HttpOnly`; the CSRF token is a separate cookie plus a
  response field, sent back as `X-CSRF-Token`.
- Mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`) are rejected with `403`
  unless the header hash matches the session's stored CSRF hash
  (constant-time comparison).
- Login and password-reset endpoints opt out of CSRF because no session exists
  yet, but remain origin-checked.
- Any mutating request carrying an `Origin` header not listed in
  `CORS_ORIGINS` is rejected before authentication.
- CORS is credential-aware and restricted to configured origins; it is not a
  wildcard.

## Authorization

- Global `preHandler` is **default deny**: every route requires a valid session
  unless it explicitly sets `config.public`.
- Every handler calls `requirePermission(request, "<permission>")`. Roles are
  stored in the database; permissions are checked per request, so revocation is
  immediate.
- System roles: `ADMIN_PHARMACIST` (all permissions) and `CASHIER` (POS, sales
  viewing, customers and customer returns only).
- Sensitive operations have dedicated permissions: `sales.reverse`,
  `reports.financial`, `audit.view`, `users.manage`, `settings.manage`.
- Deactivating a user immediately invalidates their sessions.

## Rate limiting and abuse resistance

- Global rate limit: 600 requests per minute per client (effectively unlimited
  in tests).
- Login lockout provides brute-force resistance; responses do not reveal account
  state.
- File uploads are capped by `MAX_UPLOAD_BYTES` (default 10 MiB) and one file per
  request.
- Idempotency keys prevent duplicate sales and receipts from retries.

## Input and data handling

- All request bodies, params and queries are parsed with Zod; unknown fields are
  stripped and invalid values rejected with `400`.
- Prisma parameterises queries. Raw SQL uses bound parameters; identifiers are
  never interpolated from user input.
- Money is `Decimal` server-side; no floating-point arithmetic for totals.
- Server-side pricing: the client sends medicine ids and quantities, never
  prices, totals, stock movements or document numbers.
- FEFO allocation locks rows and re-validates stock inside the transaction, so
  concurrent requests cannot oversell or create negative stock.

## File uploads

- Accepted types: JPEG, PNG, PDF, validated by **magic bytes**, not extension or
  declared MIME type. Contradictory declared types are rejected.
- Files are stored with random UUID names and mode `0600` under `UPLOAD_DIR`.
- Files are **not** served statically. Downloads go through
  `GET /invoices/:id/file`, which requires `invoices.view`; storage keys are
  resolved and checked to stay inside the upload root.
- Filename handling sanitises download names.
- Antivirus scanning is not built in; see [limitations](limitations.md).

## Secrets and AI

- `LOVABLE_API_KEY` and `AI_API_KEY` stay server-side; no secret is exposed to
  the browser bundle.
- AI extraction is optional (`AI_PROVIDER=none` by default). Even when enabled,
  extraction only proposes line items: a pharmacist must review and verify, and
  posting stock is a separate explicit action.
- Environment files are git-ignored; `.env.example` contains placeholders only.

## Audit trail

- Mutating operations write an `AuditLog` row with actor, action, module,
  entity, before/after payloads, IP and correlation id.
- Sensitive values (password hashes, tokens, API keys) are redacted before
  storage. Dates, buffers and Prisma `Decimal` values are serialised safely.
- The API exposes read-only audit endpoints; there is no update/delete route.
- Login failures, password changes/resets, user role changes and settings
  changes are audited.

## Transport and deployment assumptions

- TLS termination is expected in production; set `COOKIE_SECURE=true` and
  `COOKIE_SAME_SITE=lax` (or `none` with HTTPS for cross-site deployments).
- The API should not be exposed without a reverse proxy that enforces HTTPS,
  request size limits and, optionally, IP allow-listing for admin routes.
- PostgreSQL should not be publicly reachable.
- `UPLOAD_DIR` must be private storage included in backups.

## Known gaps

See [limitations](limitations.md). Notably: no antivirus, no email delivery for
password resets, no MFA, and no per-IP login throttling beyond the global rate
limit and account lockout.
