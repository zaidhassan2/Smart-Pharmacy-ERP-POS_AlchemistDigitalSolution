#!/usr/bin/env bash
# End-to-end smoke test against a running MediFlow backend.
#
# Usage:
#   API_BASE_URL=http://127.0.0.1:4000/api/v1 \
#   ADMIN_EMAIL=admin@mediflow.local \
#   ADMIN_PASSWORD='MediFlow!Dev2026' \
#   ./scripts/smoke-e2e.sh
#
# It signs in, exercises every major workflow (dashboard, reports, POS,
# customer/supplier returns, purchase orders, invoices, alerts, users,
# settings, audit) and exits non-zero on the first failed check.
#
# Requirements: curl, jq. Run it against a development database only: it
# creates sales, returns, purchase orders and a temporary cashier account.
set -uo pipefail

API="${API_BASE_URL:-http://127.0.0.1:4000/api/v1}"
EMAIL="${ADMIN_EMAIL:-admin@mediflow.local}"
PASSWORD="${ADMIN_PASSWORD:-MediFlow!Dev2026}"

WORKDIR="$(mktemp -d)"
JAR="$WORKDIR/cookies.txt"
PNG="$WORKDIR/invoice.png"
PASS=0
FAIL=0

cleanup() {
  rm -rf "$WORKDIR"
}
trap cleanup EXIT

check() {
  local name="$1"
  local json="$2"
  if [ "$(echo "$json" | jq -r '.success // false' 2>/dev/null)" = "true" ]; then
    echo "PASS  $name"
    PASS=$((PASS + 1))
  else
    echo "FAIL  $name -> $(echo "$json" | jq -c '.error // .' 2>/dev/null | head -c 300)"
    FAIL=$((FAIL + 1))
  fi
}

LOGIN=$(curl -s -c "$JAR" -H 'content-type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" "$API/auth/login")
check "auth.login" "$LOGIN"
if [ "$(echo "$LOGIN" | jq -r '.success // false')" != "true" ]; then
  echo "Cannot continue without a valid administrator login."
  exit 1
fi
CSRF=$(echo "$LOGIN" | jq -r '.data.csrfToken // empty')
AUTH=(-b "$JAR" -c "$JAR" -H "x-csrf-token: $CSRF")

get() { curl -s "${AUTH[@]}" "$API$1"; }
post() { curl -s "${AUTH[@]}" -H 'content-type: application/json' -d "$2" "$API$1"; }
patch() { curl -s "${AUTH[@]}" -X PATCH -H 'content-type: application/json' -d "$2" "$API$1"; }

STAMP=$(date +%s)
TODAY=$(date +%F)
FROM=$(date -d '30 days ago' +%F 2>/dev/null || date -v-30d +%F)

check "auth.me" "$(get /auth/me)"

DASH=$(get /dashboard/overview)
check "dashboard.overview" "$DASH"

check "reports.sales" "$(get "/reports/sales?from=$FROM&to=$TODAY")"
check "reports.purchases" "$(get "/reports/purchases?from=$FROM&to=$TODAY")"
check "reports.pnl" "$(get "/reports/profit-loss?from=$FROM&to=$TODAY")"
check "reports.inventory" "$(get /reports/inventory)"
check "reports.expiry" "$(get "/reports/expiry?withinDays=90")"

MEDS=$(get "/medicines?status=in&pageSize=50")
check "medicines.list" "$MEDS"
MED_ID=$(echo "$MEDS" | jq -r '[.data[] | select(.totalStock > 2)][0].id // empty')
if [ -z "$MED_ID" ]; then
  echo "FAIL  pos.sale -> no saleable medicine in the database"
  FAIL=$((FAIL + 1))
else
  SALE=$(curl -s "${AUTH[@]}" -H 'content-type: application/json' \
    -H "idempotency-key: smoke-sale-$STAMP" \
    -d "{\"items\":[{\"medicineId\":\"$MED_ID\",\"quantity\":1}],\"paymentMethod\":\"CASH\"}" \
    "$API/pos/sales")
  check "pos.sale" "$SALE"
  SALE_ID=$(echo "$SALE" | jq -r '.data.id // empty')
  SALE_ITEM=$(echo "$SALE" | jq -r '.data.items[0].id // empty')

  if [ -n "$SALE_ID" ] && [ -n "$SALE_ITEM" ]; then
    RET=$(post /customer-returns \
      "{\"saleId\":\"$SALE_ID\",\"reason\":\"CUSTOMER_CHANGED_MIND\",\"items\":[{\"saleItemId\":\"$SALE_ITEM\",\"quantity\":1}]}")
    check "customer-returns.create" "$RET"
    RET_ID=$(echo "$RET" | jq -r '.data.id // empty')
    RET_ITEM=$(echo "$RET" | jq -r '.data.items[0].id // empty')
    if [ -n "$RET_ID" ] && [ -n "$RET_ITEM" ]; then
      # DAMAGED is always a valid disposition; SALEABLE would be rejected if the
      # FEFO batch happened to be expired.
      check "customer-returns.approve" \
        "$(post "/customer-returns/$RET_ID/approve" "{\"items\":[{\"returnItemId\":\"$RET_ITEM\",\"disposition\":\"DAMAGED\"}]}")"
      check "customer-returns.refund" "$(post "/customer-returns/$RET_ID/refund" '{"method":"CASH"}')"
    fi
  fi
fi

BATCH_LINE=$(echo "$MEDS" | jq -r '[.data[].batches[] | select(.availableQty > 1 and .supplierId != null)][0] | "\(.id) \(.supplierId)"')
BATCH_ID=$(echo "$BATCH_LINE" | awk '{print $1}')
SUPPLIER_ID=$(echo "$BATCH_LINE" | awk '{print $2}')
if [ -n "$BATCH_ID" ] && [ "$BATCH_ID" != "null" ]; then
  SRET=$(post /supplier-returns \
    "{\"supplierId\":\"$SUPPLIER_ID\",\"reason\":\"NEAR_EXPIRY\",\"items\":[{\"batchId\":\"$BATCH_ID\",\"quantity\":1}]}")
  check "supplier-returns.create" "$SRET"
  SRET_ID=$(echo "$SRET" | jq -r '.data.id // empty')
  if [ -n "$SRET_ID" ]; then
    check "supplier-returns.confirm" "$(post "/supplier-returns/$SRET_ID/confirm" '{}')"
    check "supplier-returns.credit" "$(post "/supplier-returns/$SRET_ID/credit" '{"reference":"Smoke test credit"}')"
    check "supplier-returns.settle" "$(post "/supplier-returns/$SRET_ID/settle" '{}')"
  fi
fi

check "alerts.evaluate" "$(post /alerts/evaluate '{}')"
ALERTS=$(get "/alerts?status=all&pageSize=10")
check "alerts.list" "$ALERTS"
ALERT_ID=$(echo "$ALERTS" | jq -r '[.data[] | select(.status != "RESOLVED")][0].id // empty')
if [ -n "$ALERT_ID" ]; then
  check "alerts.acknowledge" "$(patch "/alerts/$ALERT_ID/acknowledge" '{}')"
  check "alerts.resolve" "$(patch "/alerts/$ALERT_ID/resolve" '{}')"
fi

SETTINGS=$(get /settings)
check "settings.get" "$SETTINGS"
THRESHOLD=$(echo "$SETTINGS" | jq -r '.data.lowStockThreshold // 10')
check "settings.update" "$(patch /settings "{\"globalLowStockThreshold\":$THRESHOLD}")"

check "users.list" "$(get "/users?status=all")"
NEW_USER=$(post /users \
  "{\"name\":\"Smoke Test Cashier\",\"email\":\"smoke.cashier.$STAMP@mediflow.local\",\"password\":\"Smoke!Password2026\",\"roleKey\":\"CASHIER\"}")
check "users.create" "$NEW_USER"
NEW_USER_ID=$(echo "$NEW_USER" | jq -r '.data.id // empty')
if [ -n "$NEW_USER_ID" ]; then
  check "users.deactivate" "$(patch "/users/$NEW_USER_ID" '{"isActive":false}')"
  check "users.unlock" "$(post "/users/$NEW_USER_ID/unlock" '{}')"
fi

check "audit.list" "$(get "/audit-logs?pageSize=10")"

PO_LIST=$(get "/purchase-orders?pageSize=50")
check "purchase-orders.list" "$PO_LIST"
PO_ID=$(echo "$PO_LIST" | jq -r '[.data[] | select(.status=="Ordered" or .status=="Partially Received")][0].id // empty')
if [ -z "$PO_ID" ] && [ -n "$MED_ID" ]; then
  SUPPLIERS=$(get /suppliers)
  SUP2=$(echo "$SUPPLIERS" | jq -r '.data[0].id // empty')
  if [ -n "$SUP2" ]; then
    CREATED=$(post /purchase-orders \
      "{\"supplierId\":\"$SUP2\",\"items\":[{\"medicineId\":\"$MED_ID\",\"orderedQty\":2,\"unitPrice\":10}]}")
    check "purchase-orders.create" "$CREATED"
    PO_ID=$(echo "$CREATED" | jq -r '.data.id // empty')
    [ -n "$PO_ID" ] && check "purchase-orders.submit" "$(post "/purchase-orders/$PO_ID/submit" '{}')"
  fi
fi
if [ -n "$PO_ID" ]; then
  PO_DETAIL=$(get "/purchase-orders/$PO_ID")
  PO_ITEM=$(echo "$PO_DETAIL" | jq -r '.data.items[0].id // empty')
  OUT_QTY=$(echo "$PO_DETAIL" | jq -r '.data.items[0].outstandingQty // 1')
  if [ -n "$PO_ITEM" ]; then
    check "purchase-orders.receipt" \
      "$(post "/purchase-orders/$PO_ID/receipts" \
        "{\"items\":[{\"purchaseOrderItemId\":\"$PO_ITEM\",\"quantity\":$OUT_QTY,\"batchNumber\":\"SMOKE-$STAMP\",\"expiryDate\":\"2028-12-31\",\"purchasePrice\":10,\"mrp\":15}]}")"
    check "purchase-orders.complete" "$(post "/purchase-orders/$PO_ID/complete" '{}')"
  fi
fi

SUPPLIER_ID=$(get /suppliers | jq -r '.data[0].id // empty')
if [ -n "$SUPPLIER_ID" ] && [ -n "$MED_ID" ]; then
  # A unique trailing comment keeps the file signature valid but avoids the
  # duplicate-document hash check on repeated smoke runs.
  printf 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' | base64 -d > "$PNG"
  echo "smoke-$STAMP" >> "$PNG"
  UPLOAD=$(curl -s "${AUTH[@]}" -F "file=@$PNG;type=image/png" -F "supplierId=$SUPPLIER_ID" "$API/invoices/upload")
  check "invoices.upload" "$UPLOAD"
  INVOICE_ID=$(echo "$UPLOAD" | jq -r '.data.id // empty')
  if [ -n "$INVOICE_ID" ]; then
    check "invoices.process" "$(post "/invoices/$INVOICE_ID/process" '{}')"
    check "invoices.updateItems" \
      "$(patch "/invoices/$INVOICE_ID/items" \
        "{\"supplierId\":\"$SUPPLIER_ID\",\"invoiceNumber\":\"SMOKE-$STAMP\",\"items\":[{\"medicineId\":\"$MED_ID\",\"medicineName\":\"Smoke test\",\"batchNumber\":\"INV-$STAMP\",\"expiryDate\":\"2028-12-31\",\"quantity\":2,\"unitPrice\":9,\"mrp\":14}]}")"
    check "invoices.verify" "$(post "/invoices/$INVOICE_ID/verify" '{}')"
    check "invoices.post" "$(post "/invoices/$INVOICE_ID/post" '{}')"
  fi
fi

echo
echo "RESULT pass=$PASS fail=$FAIL"
[ "$FAIL" -eq 0 ]
