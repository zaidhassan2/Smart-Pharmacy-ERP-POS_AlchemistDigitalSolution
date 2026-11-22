# API

Base URL: `http://127.0.0.1:4000/api/v1` in development. The generated
specification is [`openapi.json`](openapi.json); interactive docs are served at
`/docs` in development.

## Conventions

- JSON request/response bodies.
- Success: `{ "success": true, "data": ... }`; paginated lists add
  `{ "meta": { "page", "pageSize", "total", "totalPages" } }`.
- Error: `{ "success": false, "error": { "code", "message", "details?" }, "correlationId" }`.
- Dates: `YYYY-MM-DD` for business dates; ISO-8601 timestamps elsewhere.
- Money: numbers in the API (2 decimals); stored as `NUMERIC(12,2)`.
- Quantities: integers.
- Correlation id is returned in the body and the `x-request-id` header.

## Authentication

1. `POST /auth/login` with `{ email, password }`.
   - Sets `mf_session` (HttpOnly) and `mf_csrf` cookies.
   - Returns the user, permissions and `csrfToken`.
2. Send `mf_session` on every request (`credentials: "include"`).
3. Send `X-CSRF-Token: <csrfToken>` on `POST`, `PUT`, `PATCH`, `DELETE`.
4. `POST /auth/refresh` rotates the session and returns a new CSRF token.
5. `POST /auth/logout` clears the session.

Other auth endpoints: `GET /auth/me`, `POST /auth/change-password`,
`POST /auth/forgot-password`, `POST /auth/reset-password`.
Login failures are generic; repeated failures lock the account for a cooling
period. All non-public routes require a valid session; permission failures
return `403`.

## Pagination

List endpoints accept `page` (1-based), `pageSize` (bounded), `search` where
documented, and domain filters. Responses include `meta`.

## Idempotency

`POST /pos/sales` and purchase-order receipts accept an `Idempotency-Key`
header (sales also accept `idempotencyKey` in the body). Repeating the same key
with the same payload returns the original response and does not repeat stock
movements. Reusing a key with a different payload returns `409`.

## Endpoint catalogue

### Auth
| Method | Path | Permission |
| --- | --- | --- |
| POST | `/auth/login` | public |
| POST | `/auth/logout` | session |
| GET | `/auth/me` | session |
| POST | `/auth/refresh` | session |
| POST | `/auth/change-password` | session |
| POST | `/auth/forgot-password` | public |
| POST | `/auth/reset-password` | public |

### Catalogue and inventory
| Method | Path | Permission |
| --- | --- | --- |
| GET/POST | `/categories` | `categories.view` / `categories.manage` |
| PATCH/DELETE | `/categories/:id` | `categories.manage` |
| GET/POST | `/medicines` | `medicines.view` / `medicines.manage` |
| GET/PATCH/DELETE | `/medicines/:id` | `medicines.view` / `medicines.manage` |
| GET | `/medicines/:id/batches` | `batches.view` |
| GET | `/medicines/:id/movements` | `inventory.view` |
| GET | `/inventory` | `inventory.view` |
| GET | `/inventory/valuation` | `inventory.view` |
| GET | `/inventory/movements` | `inventory.view` |
| POST | `/inventory/manual-entry` | `inventory.manage` |
| POST | `/inventory/adjustments` | `inventory.manage` |
| GET | `/inventory/low-stock` | `inventory.view` |
| GET | `/inventory/expiry` | `inventory.view` |

### Suppliers and procurement
| Method | Path | Permission |
| --- | --- | --- |
| GET/POST | `/suppliers` | `suppliers.view` / `suppliers.manage` |
| GET/PATCH/DELETE | `/suppliers/:id` | `suppliers.view` / `suppliers.manage` |
| GET | `/suppliers/:id/history` | `suppliers.view` |
| GET/POST | `/purchase-orders` | `purchase_orders.view` / `purchase_orders.manage` |
| GET/PATCH | `/purchase-orders/:id` | `purchase_orders.view` / `purchase_orders.manage` |
| POST | `/purchase-orders/:id/submit` | `purchase_orders.manage` |
| POST | `/purchase-orders/:id/cancel` | `purchase_orders.manage` |
| POST | `/purchase-orders/:id/complete` | `purchase_orders.manage` |
| GET/POST | `/purchase-orders/:id/receipts` | `purchase_orders.view` / `purchase_orders.manage` |

### Supplier invoices
| Method | Path | Permission |
| --- | --- | --- |
| POST | `/invoices/upload` | `invoices.manage` |
| GET | `/invoices` | `invoices.view` |
| GET | `/invoices/:id` | `invoices.view` |
| GET | `/invoices/:id/file` | `invoices.view` |
| POST | `/invoices/:id/process` | `invoices.manage` |
| PATCH | `/invoices/:id/items` | `invoices.manage` |
| POST | `/invoices/:id/verify` | `invoices.manage` |
| POST | `/invoices/:id/post` | `invoices.manage` |

Uploads are validated by file signature, size and type, stored under
`UPLOAD_DIR` and served only through the authenticated file endpoint.

### Point of sale
| Method | Path | Permission |
| --- | --- | --- |
| GET | `/pos/products` | `pos.sell` |
| POST | `/pos/quote` | `pos.sell` |
| POST | `/pos/sales` | `pos.sell` |
| GET | `/sales` | `sales.view` |
| GET | `/sales/:id` | `sales.view` |
| GET | `/sales/:id/receipt` | `sales.view` |
| POST | `/sales/:id/reverse` | `sales.reverse` |

### Customers and returns
| Method | Path | Permission |
| --- | --- | --- |
| GET/POST | `/customers` | `customers.view` / `customers.manage` |
| GET/PATCH/DELETE | `/customers/:id` | `customers.view` / `customers.manage` |
| GET | `/customers/:id/sales` | `customers.view` |
| GET | `/customer-returns/eligible` | `customer_returns.view` |
| GET/POST | `/customer-returns` | `customer_returns.view` / `customer_returns.manage` |
| GET | `/customer-returns/:id` | `customer_returns.view` |
| POST | `/customer-returns/:id/approve` | `customer_returns.manage` |
| POST | `/customer-returns/:id/reject` | `customer_returns.manage` |
| POST | `/customer-returns/:id/refund` | `customer_returns.manage` |
| GET/POST | `/supplier-returns` | `supplier_returns.view` / `supplier_returns.manage` |
| GET | `/supplier-returns/:id` | `supplier_returns.view` |
| POST | `/supplier-returns/:id/confirm` | `supplier_returns.manage` |
| POST | `/supplier-returns/:id/credit` | `supplier_returns.manage` |
| POST | `/supplier-returns/:id/settle` | `supplier_returns.manage` |

### Alerts, dashboard, reports
| Method | Path | Permission |
| --- | --- | --- |
| GET | `/alerts` | `alerts.view` |
| GET | `/alerts/summary` | `alerts.view` |
| GET/PATCH | `/alerts/preferences` | `alerts.view` / `alerts.manage` |
| POST | `/alerts/evaluate` | `alerts.manage` |
| POST | `/alerts/:id/acknowledge` | `alerts.manage` |
| POST | `/alerts/:id/resolve` | `alerts.manage` |
| POST | `/alerts/:id/create-purchase-order` | `alerts.manage` |
| GET | `/dashboard/overview` | `dashboard.view` |
| GET | `/dashboard/sales` | `dashboard.view` |
| GET | `/dashboard/inventory` | `dashboard.view` |
| GET | `/dashboard/recent-activity` | `dashboard.view` |
| GET | `/reports/sales` | `reports.financial` |
| GET | `/reports/purchases` | `reports.financial` |
| GET | `/reports/profit-loss` | `reports.financial` |
| GET | `/reports/inventory` | `reports.inventory` |
| GET | `/reports/expiry` | `reports.inventory` |
| GET | `/reports/stock-movements` | `reports.inventory` |

Reports accept `from`, `to` (`YYYY-MM-DD`, pharmacy timezone), `format=json|csv`,
and where relevant `groupBy`, `withinDays`.

### Users, settings, audit
| Method | Path | Permission |
| --- | --- | --- |
| GET/POST | `/users` | `users.manage` |
| GET/PATCH/DELETE | `/users/:id` | `users.manage` |
| GET | `/users/roles` | `users.manage` |
| POST | `/users/:id/reset-password` | `users.manage` |
| POST | `/users/:id/unlock` | `users.manage` |
| GET | `/settings` | `settings.view` |
| PATCH | `/settings` | `settings.manage` |
| GET | `/audit-logs` | `audit.view` |
| GET | `/audit-logs/:id` | `audit.view` |
| GET | `/audit-logs/modules` | `audit.view` |

`GET /health` is public and reports database connectivity.
