export interface PermissionDefinition {
  code: string;
  module: string;
  description: string;
}

export const PERMISSIONS: PermissionDefinition[] = [
  { code: "dashboard.view", module: "dashboard", description: "View executive dashboard" },
  { code: "medicines.view", module: "medicines", description: "View medicines" },
  { code: "medicines.manage", module: "medicines", description: "Create/update/archive medicines" },
  { code: "categories.view", module: "categories", description: "View categories" },
  { code: "categories.manage", module: "categories", description: "Manage categories" },
  { code: "batches.view", module: "inventory", description: "View medicine batches" },
  { code: "inventory.view", module: "inventory", description: "View stock and movements" },
  { code: "inventory.manage", module: "inventory", description: "Manual stock entry and adjustments" },
  { code: "inventory.scan", module: "inventory", description: "Medicine barcode scanning and smart stock entry" },
  { code: "suppliers.view", module: "suppliers", description: "View suppliers" },
  { code: "suppliers.manage", module: "suppliers", description: "Manage suppliers" },
  { code: "purchase_orders.view", module: "procurement", description: "View purchase orders" },
  { code: "purchase_orders.manage", module: "procurement", description: "Create/receive purchase orders" },
  { code: "invoices.view", module: "invoices", description: "View supplier invoices" },
  { code: "invoices.manage", module: "invoices", description: "Upload/verify/post supplier invoices" },
  { code: "pos.sell", module: "pos", description: "Complete counter sales" },
  { code: "sales.view", module: "sales", description: "View sales history and receipts" },
  { code: "sales.reverse", module: "sales", description: "Reverse a completed sale" },
  { code: "customers.view", module: "customers", description: "View customers" },
  { code: "customers.manage", module: "customers", description: "Manage customers" },
  { code: "customer_returns.view", module: "customer_returns", description: "View customer returns" },
  { code: "customer_returns.manage", module: "customer_returns", description: "Create/inspect/refund customer returns" },
  { code: "supplier_returns.view", module: "supplier_returns", description: "View supplier returns" },
  { code: "supplier_returns.manage", module: "supplier_returns", description: "Create/confirm supplier returns" },
  { code: "alerts.view", module: "alerts", description: "View alerts" },
  { code: "alerts.manage", module: "alerts", description: "Acknowledge/resolve alerts" },
  { code: "reports.inventory", module: "reports", description: "View inventory reports" },
  { code: "reports.financial", module: "reports", description: "View financial reports" },
  { code: "expenses.view", module: "expenses", description: "View operating expenses" },
  { code: "expenses.manage", module: "expenses", description: "Record and manage operating expenses" },
  { code: "users.manage", module: "users", description: "Manage application users" },
  { code: "settings.view", module: "settings", description: "View pharmacy settings" },
  { code: "settings.manage", module: "settings", description: "Update pharmacy settings" },
  { code: "audit.view", module: "audit", description: "View audit trail" },
];

export const ROLE_KEYS = {
  ADMIN_PHARMACIST: "ADMIN_PHARMACIST",
  CASHIER: "CASHIER",
} as const;

export type RoleKey = (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS];

export const ROLE_DEFINITIONS: Array<{
  key: RoleKey;
  name: string;
  description: string;
  permissions: string[];
}> = [
  {
    key: ROLE_KEYS.ADMIN_PHARMACIST,
    name: "Administrator Pharmacist",
    description: "Full operational, financial and administrative access",
    permissions: PERMISSIONS.map((permission) => permission.code),
  },
  {
    key: ROLE_KEYS.CASHIER,
    name: "Cashier / Sales Counter",
    description: "Counter sales, customer lookup and customer returns",
    permissions: [
      "pos.sell",
      "sales.view",
      "customers.view",
      "customers.manage",
      "customer_returns.view",
      "customer_returns.manage",
      "medicines.view",
      "categories.view",
      "batches.view",
      "inventory.view",
    ],
  },
];

export const ADMIN_PERMISSION_SET = new Set(ROLE_DEFINITIONS[0]?.permissions ?? []);
