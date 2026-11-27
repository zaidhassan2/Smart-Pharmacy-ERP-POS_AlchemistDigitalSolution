import { api, apiPage, isApiMode, setCsrfToken } from "./api-client";
import type {
  AuditLogItem,
  Batch,
  CategoryInfo,
  Customer,
  CustomerReturn,
  Medicine,
  MedicineCategory,
  PharmacySettings,
  PurchaseOrder,
  Role,
  SaleTransaction,
  Supplier,
  SupplierReturn,
} from "@/types/pharmacy";

export { isApiMode };
export { errorMessage } from "./api-client";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  roleName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  permissions: string[];
}

export interface AuthResponse {
  user: SessionUser;
  csrfToken?: string;
  settings?: ApiSettings;
}

/**
 * The API returns role keys (`ADMIN_PHARMACIST`, `CASHIER`); the UI uses the
 * two-value `Role` union. Normalise at the boundary so every consumer gets a
 * value it can compare against.
 */
function normalizeRole(role: string): Role {
  return role.toUpperCase().includes("CASHIER") ? "cashier" : "admin";
}

function normalizeAuthResponse(response: AuthResponse): AuthResponse {
  return {
    ...response,
    user: {
      ...response.user,
      role: normalizeRole(String(response.user.role)),
    },
  };
}

export type ApiSettings = PharmacySettings & {
  timezone?: string;
  taxEnabled?: boolean;
  taxInclusive?: boolean;
  poPrefix?: string;
  returnPrefix?: string;
  debitPrefix?: string;
  numberPadding?: number;
  includeYear?: boolean;
  alertEvaluationEnabled?: boolean;
};

export type ApiBatch = Batch & {
  id: string;
  medicineId: string;
  supplierId?: string | null;
  rawStatus?: string;
  sourceBatchId?: string | null;
  mfgDateIso?: string | null;
  expiryDateIso?: string | null;
  location?: string;
};

export type ApiMedicine = Medicine & {
  categoryId: string;
  brandName?: string;
  isActive?: boolean;
  unitType?: string;
  expiryAlertDays?: number | null;
  gtin?: string;
  strength?: string;
  activeIngredient?: string;
  registrationNumber?: string;
  description?: string;
  packSize?: string;
  batches: ApiBatch[];
};

export type ApiCategory = CategoryInfo & { isActive?: boolean; icon?: string | null };
export type ApiSupplier = Supplier & { ntn?: string; notes?: string; isActive?: boolean };
export type ApiPurchaseOrder = PurchaseOrder & {
  rawStatus: string;
  createdBy?: string;
  orderDateIso?: string | null;
  expectedDeliveryIso?: string | null;
  submittedAt?: string | null;
  completedAt?: string | null;
  receipts?: Array<{ id: string; receiptNumber: string; receivedAt: string }>;
  items: Array<
    PurchaseOrder["items"][number] & {
      id: string;
      outstandingQty: number;
    }
  >;
};
export type ApiSale = SaleTransaction & {
  rawStatus: string;
  rawPaymentMethod: string;
  amountPaid: number;
  change: number;
  refundedTotal: number;
  items: Array<
    SaleTransaction["items"][number] & {
      id: string;
      medicineId: string;
      returnedQty: number;
      allocations: Array<{
        id: string;
        batchId: string;
        batchNumber: string;
        quantity: number;
        unitCost: number;
        unitPrice: number;
        returnedQty: number;
      }>;
    }
  >;
};
export type ApiCustomerReturn = CustomerReturn & {
  rawStatus: string;
  saleId: string;
  reason?: string;
  refund?: { amount: number; method: string } | null;
  items: Array<
    CustomerReturn["items"][number] & {
      id: string;
      medicineId: string;
      batchId?: string | null;
      disposition?: string;
      quarantineBatchId?: string | null;
    }
  >;
};
export type ApiSupplierReturn = SupplierReturn & {
  rawStatus: string;
  supplierId: string;
  reason?: string;
  processedBy?: string;
  items: Array<
    SupplierReturn["items"][number] & {
      id: string;
      medicineId: string;
      batchId: string;
    }
  >;
};

export interface ApiAlert {
  id: string;
  type: string;
  typeLabel: string;
  severity: string;
  status: "OPEN" | "ACKNOWLEDGED" | "RESOLVED";
  medicineId: string | null;
  medicineName: string | null;
  category: string | null;
  batchId: string | null;
  batchNumber: string | null;
  expiryDate: string | null;
  quantity: number | null;
  title: string;
  message: string;
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
}

export interface ApiStaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  roleKey: string;
  roleName: string;
  status: "Active" | "Inactive";
  isActive: boolean;
  lastActive: string;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface ApiReportSales {
  currency: string;
  range: { from: string; to: string };
  summary: {
    saleCount: number;
    grossSales: number;
    discounts: number;
    tax: number;
    refunds: number;
    netSales: number;
    cogs: number;
    grossProfit: number;
    averageSale: number;
  };
  daily: Array<{ day: string; sales: number; saleCount: number }>;
  categories: Array<{ name: string; revenue: number; quantity: number }>;
  medicines: Array<{ medicine: string; quantity: number; revenue: number }>;
  cashiers: Array<{ cashier: string; sales: number; saleCount: number }>;
  payments: Array<{ method: string; amount: number; count: number }>;
  trend: Array<{ month: string; sales: number; cogs: number; profit: number }>;
}

export interface ApiReportPurchases {
  currency: string;
  range: { from: string; to: string };
  summary: {
    orderCount: number;
    purchaseValue: number;
    supplierReturnValue: number;
    supplierReturnCount: number;
  };
  suppliers: Array<{
    supplier: string;
    orderCount: number;
    purchaseValue: number;
    supplierReturnValue: number;
  }>;
  outstandingOrders: Array<{
    id: string;
    poNumber: string;
    supplierName: string;
    status: string;
    orderDate: string;
    expectedDeliveryDate: string | null;
    totalAmount: number;
    outstandingLines: number;
  }>;
}

export interface ApiReportPnl {
  currency: string;
  range: { from: string; to: string };
  revenue: {
    grossSales: number;
    discounts: number;
    tax: number;
    customerRefunds: number;
    netSales: number;
  };
  costOfGoodsSold: number;
  grossProfit: number;
  supplierReturns: { value: number; count: number; note: string };
  operatingExpenses: { value: number | null; note: string };
  operatingProfit: number | null;
  netProfit: number | null;
  trend: Array<{ month: string; sales: number; cogs: number; profit: number }>;
}

export interface ApiReportInventory {
  currency: string;
  summary: {
    quantity: number;
    costValue: number;
    retailValue: number;
    batchCount: number;
    expiredQuantity: number;
    expiredCostValue: number;
    expiredBatchCount: number;
  };
  lowStockCount: number;
  rows: Array<{
    medicineId: string;
    medicine: string;
    category: string;
    stock: number;
    threshold: number;
    lowStock: boolean;
    costValue: number;
    retailValue: number;
    earliestExpiry: string | null;
  }>;
  movements: Array<{ type: string; quantityChange: number; movements: number }>;
}

export interface ApiReportExpiry {
  currency: string;
  withinDays: number;
  expiredCount: number;
  expiringCount: number;
  valuation: number;
  rows: Array<{
    batchId: string;
    medicine: string;
    category: string;
    supplier: string;
    batchNumber: string;
    expiryDate: string;
    daysRemaining: number;
    quantity: number;
    status: string;
    valuation: number;
    expired: boolean;
  }>;
}

export interface ApiInvoiceItem {
  id: string;
  medicineId?: string | null;
  medicineName: string;
  genericFormula?: string;
  categorySuggestion?: string;
  batchNumber: string;
  mfgDate?: string | null;
  expiryDate?: string | null;
  quantity: number;
  unitPrice: number;
  mrp: number;
  confidence?: number;
  matchStatus?: string;
  purchaseOrderItemId?: string | null;
  note?: string;
}

export interface ApiInvoice {
  id: string;
  supplierId: string | null;
  supplierName?: string;
  purchaseOrderId?: string | null;
  purchaseOrderNumber?: string | null;
  invoiceNumber?: string | null;
  invoiceDate?: string | null;
  originalFilename?: string;
  fileType?: string;
  fileSize?: number;
  status: string;
  totalAmount?: number | null;
  notes?: string;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  postedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  receipt?: { id: string; receiptNumber: string; receivedAt: string } | null;
  jobs?: Array<{
    id: string;
    status: string;
    provider: string | null;
    attempts: number;
    error: string | null;
    createdAt: string;
  }>;
  items?: ApiInvoiceItem[];
}

export interface ApiQuote {
  currency: string;
  lines: Array<{
    medicineId: string;
    medicineName: string;
    quantity: number;
    allocations: Array<{
      batchId: string;
      batchNumber: string;
      quantity: number;
      unitPrice: number;
      expiryDate: string;
    }>;
  }>;
  totals: { subtotal: number; discount: number; tax: number; grandTotal: number };
}

async function fetchAllPages<T>(
  path: string,
  query: Record<string, string | number | boolean | undefined> = {},
): Promise<T[]> {
  const first = await api.page<T>(path, { ...query, page: 1, pageSize: 200 });
  const totalPages = first.meta?.totalPages ?? 1;
  if (totalPages <= 1) return first.data;
  const pages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      api.page<T>(path, { ...query, page: index + 2, pageSize: 200 }),
    ),
  );
  return pages.reduce<T[]>((all, page) => all.concat(page.data), first.data);
}

export const authApi = {
  async login(email: string, password: string): Promise<AuthResponse> {
    const result = await api.post<AuthResponse>("/auth/login", { email, password });
    if (result.csrfToken) setCsrfToken(result.csrfToken);
    return normalizeAuthResponse(result);
  },
  async me(): Promise<AuthResponse> {
    return normalizeAuthResponse(await api.get<AuthResponse>("/auth/me"));
  },
  logout: async () => {
    try {
      return await api.post<{ loggedOut: boolean }>("/auth/logout");
    } finally {
      setCsrfToken(null);
    }
  },
  refresh: async () => {
    const result = await api.post<{ refreshed: boolean; csrfToken: string }>("/auth/refresh");
    if (result.csrfToken) setCsrfToken(result.csrfToken);
    return result;
  },
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<{ changed: boolean }>("/auth/change-password", { currentPassword, newPassword }),
  forgotPassword: (email: string) =>
    api.post<{ message: string; devToken?: string }>("/auth/forgot-password", { email }),
  resetPassword: (token: string, newPassword: string) =>
    api.post<{ reset: boolean }>("/auth/reset-password", { token, newPassword }),
};

export const catalogueApi = {
  categories: (includeArchived = false) =>
    api.get<ApiCategory[]>("/categories", { includeArchived: String(includeArchived) }),
  createCategory: (body: {
    name: string;
    description?: string | undefined;
    icon?: string | undefined;
    color?: string | undefined;
    isActive?: boolean | undefined;
  }) => api.post<ApiCategory>("/categories", body),
  updateCategory: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiCategory>(`/categories/${id}`, body),
  deleteCategory: (id: string) => api.delete<{ archived?: boolean }>(`/categories/${id}`),

  medicines: () => fetchAllPages<ApiMedicine>("/medicines", { active: "all" }),
  createMedicine: (body: Record<string, unknown>) => api.post<ApiMedicine>("/medicines", body),
  updateMedicine: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiMedicine>(`/medicines/${id}`, body),
  deleteMedicine: (id: string) => api.delete<{ archived?: boolean }>(`/medicines/${id}`),
};

export type AdjustmentKind = "ADJUSTMENT" | "DAMAGE" | "EXPIRY" | "COUNT";

export interface AdjustmentResult {
  batch: ApiBatch;
  previousQty: number;
  newQty: number;
  movementType: string;
}

export const inventoryApi = {
  manualEntry: (body: Record<string, unknown>) =>
    api.post<{ batch: ApiBatch }>("/inventory/manual-entry", body),
  adjust: (body: {
    batchId: string;
    kind?: AdjustmentKind;
    direction?: "IN" | "OUT";
    quantity?: number;
    countedQuantity?: number;
    reason: string;
  }) => api.post<AdjustmentResult>("/inventory/adjustments", body),
  lowStock: () => api.get<unknown>("/inventory/low-stock"),
  expiry: (withinDays = 90) => api.get<unknown>("/inventory/expiry", { withinDays }),
};

export interface ApiSupplierHistory {
  supplier: ApiSupplier;
  purchaseOrders: ApiPurchaseOrder[];
  returns: Array<{
    id: string;
    returnNumber: string;
    status: string;
    totalAmount: number;
    debitNoteNumber: string | null;
    createdAt: string;
    items: Array<{
      medicineName: string;
      batchNumber: string;
      quantity: number;
      totalAmount: number;
    }>;
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string | null;
    status: string;
    totalAmount: number | null;
    createdAt: string;
  }>;
  batches: Array<{
    id: string;
    medicineName: string;
    batchNumber: string;
    expiryDate: string;
    currentQty: number;
    status: string;
    purchasePrice: number;
  }>;
}

export const supplierApi = {
  list: () => fetchAllPages<ApiSupplier>("/suppliers", { active: "all" }),
  create: (body: Record<string, unknown>) => api.post<ApiSupplier>("/suppliers", body),
  update: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiSupplier>(`/suppliers/${id}`, body),
  remove: (id: string) => api.delete<{ archived?: boolean }>(`/suppliers/${id}`),
  history: (id: string) => api.get<ApiSupplierHistory>(`/suppliers/${id}/history`),
};

export const purchaseOrderApi = {
  list: () => fetchAllPages<ApiPurchaseOrder>("/purchase-orders"),
  create: (body: Record<string, unknown>) => api.post<ApiPurchaseOrder>("/purchase-orders", body),
  update: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiPurchaseOrder>(`/purchase-orders/${id}`, body),
  submit: (id: string) => api.post<ApiPurchaseOrder>(`/purchase-orders/${id}/submit`),
  cancel: (id: string) => api.post<ApiPurchaseOrder>(`/purchase-orders/${id}/cancel`),
  complete: (id: string) => api.post<ApiPurchaseOrder>(`/purchase-orders/${id}/complete`),
  receive: (id: string, body: Record<string, unknown>, idempotencyKey?: string) =>
    api.post<{ receipt: unknown; purchaseOrder: ApiPurchaseOrder }>(
      `/purchase-orders/${id}/receipts`,
      body,
      idempotencyKey ? { headers: { "idempotency-key": idempotencyKey } } : {},
    ),
};

export const customerApi = {
  list: () => fetchAllPages<Customer>("/customers"),
  create: (body: Record<string, unknown>) => api.post<Customer>("/customers", body),
  update: (id: string, body: Record<string, unknown>) =>
    api.patch<Customer>(`/customers/${id}`, body),
  remove: (id: string) => api.delete<{ archived?: boolean }>(`/customers/${id}`),
  sales: (id: string) => fetchAllPages<ApiSale>(`/customers/${id}/sales`),
};

export const posApi = {
  products: () =>
    api.get<{
      currency: string;
      taxEnabled: boolean;
      taxRate: number;
      taxInclusive: boolean;
      products: ApiMedicine[];
    }>("/pos/products"),
  quote: (body: {
    items: Array<{ medicineId: string; quantity: number }>;
    discountPercent?: number;
    customerId?: string;
  }) => api.post<ApiQuote>("/pos/quote", body),
  sell: (
    body: {
      items: Array<{ medicineId: string; quantity: number }>;
      discountPercent?: number | undefined;
      customerId?: string | undefined;
      paymentMethod?: string | undefined;
      amountPaid?: number | undefined;
      notes?: string | undefined;
    },
    idempotencyKey?: string,
  ) =>
    api.post<ApiSale>(
      "/pos/sales",
      body,
      idempotencyKey ? { headers: { "idempotency-key": idempotencyKey } } : {},
    ),
  sales: () => fetchAllPages<ApiSale>("/sales"),
  reverse: (id: string, reason: string) => api.post<ApiSale>(`/sales/${id}/reverse`, { reason }),
};

export const customerReturnApi = {
  list: (filters: { status?: string; customerId?: string; saleId?: string } = {}) =>
    fetchAllPages<ApiCustomerReturn>("/customer-returns", {
      status: filters.status ?? "all",
      customerId: filters.customerId,
      saleId: filters.saleId,
    }),
  eligible: (invoiceNumber: string) =>
    api.get<{
      sale: ApiSale;
      items: Array<{
        saleItemId: string;
        medicineId: string;
        medicineName: string;
        purchasedQty: number;
        returnedQty: number;
        remainingQty: number;
        unitPrice: number;
        allocations: Array<{
          batchId: string;
          batchNumber: string;
          quantity: number;
          returnedQty: number;
          unitPrice: number;
        }>;
      }>;
    }>("/customer-returns/eligible", { invoiceNumber }),
  create: (body: {
    saleId: string;
    reason: string;
    items: Array<{ saleItemId: string; quantity: number }>;
  }) => api.post<ApiCustomerReturn>("/customer-returns", body),
  approve: (
    id: string,
    body: { items: Array<{ returnItemId: string; disposition: string }>; notes?: string },
  ) => api.post<ApiCustomerReturn>(`/customer-returns/${id}/approve`, body),
  reject: (id: string, notes?: string) =>
    api.post<ApiCustomerReturn>(`/customer-returns/${id}/reject`, { notes }),
  refund: (id: string, method: string) =>
    api.post<ApiCustomerReturn>(`/customer-returns/${id}/refund`, { method }),
};

export const supplierReturnApi = {
  list: () => fetchAllPages<ApiSupplierReturn>("/supplier-returns", { status: "all" }),
  create: (body: {
    supplierId: string;
    reason: string;
    items: Array<{ batchId: string; quantity: number; reason?: string }>;
  }) => api.post<ApiSupplierReturn>("/supplier-returns", body),
  confirm: (id: string) => api.post<ApiSupplierReturn>(`/supplier-returns/${id}/confirm`),
  credit: (id: string, note?: string) =>
    api.post<ApiSupplierReturn>(`/supplier-returns/${id}/credit`, { note }),
  settle: (id: string) => api.post<ApiSupplierReturn>(`/supplier-returns/${id}/settle`),
};

export const alertApi = {
  list: (status: "OPEN" | "ACKNOWLEDGED" | "RESOLVED" | "all" = "all") =>
    fetchAllPages<ApiAlert>("/alerts", { status }),
  summary: () =>
    api.get<{
      expired: number;
      expiring: number;
      lowStock: number;
      acknowledged: number;
      resolved: number;
      total: number;
    }>("/alerts/summary"),
  evaluate: () =>
    api.post<{ created: number; updated: number; resolved: number }>("/alerts/evaluate"),
  acknowledge: (id: string) => api.patch<ApiAlert>(`/alerts/${id}/acknowledge`),
  resolve: (id: string) => api.patch<ApiAlert>(`/alerts/${id}/resolve`),
};

export interface ApiSalesSummary {
  saleCount: number;
  grossSales: number;
  discounts: number;
  tax: number;
  refunds: number;
  netSales: number;
  cogs: number;
  grossProfit: number;
  averageSale: number;
}

export interface ApiDashboardOverview {
  currency: string;
  timezone: string;
  today: ApiSalesSummary;
  month: ApiSalesSummary;
  inventory: {
    quantity: number;
    costValue: number;
    retailValue: number;
    batchCount: number;
    expiredQuantity: number;
    expiredCostValue: number;
    expiredBatchCount: number;
  };
  counts: {
    totalMedicines: number;
    pendingPurchaseOrders: number;
    lowStock: number;
    expiring: number;
    expiredBatches: number;
    openAlerts: number;
  };
  salesTrend: Array<{ month: string; sales: number; cogs: number; profit: number }>;
  salesByCategory: Array<{ name: string; revenue: number; quantity: number }>;
  topMedicines: Array<{ medicine: string; quantity: number; revenue: number }>;
  recentSales: ApiSale[];
  recentMovements: Array<{
    id: string;
    medicineName: string;
    batchNumber: string | null;
    type: string;
    quantityChange: number;
    previousQty: number;
    newQty: number;
    createdAt: string;
    referenceType: string | null;
    referenceId: string | null;
  }>;
}

export const dashboardApi = {
  overview: () => api.get<ApiDashboardOverview>("/dashboard/overview"),
};

export const reportApi = {
  sales: (query: { from?: string; to?: string } = {}) =>
    api.get<ApiReportSales>("/reports/sales", query),
  purchases: (query: { from?: string; to?: string } = {}) =>
    api.get<ApiReportPurchases>("/reports/purchases", query),
  pnl: (query: { from?: string; to?: string } = {}) =>
    api.get<ApiReportPnl>("/reports/profit-loss", query),
  inventory: () => api.get<ApiReportInventory>("/reports/inventory"),
  expiry: (withinDays = 90) => api.get<ApiReportExpiry>("/reports/expiry", { withinDays }),
};

export interface ApiExpenseCategory {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  expenseCount: number;
}

export interface ApiExpense {
  id: string;
  categoryId: string;
  categoryName: string;
  amount: number;
  expenseDate: string;
  description: string;
  paymentMethod: string;
  reference: string;
  createdBy: string;
  createdAt: string;
}

export interface ApiExpenseSummary {
  total: number;
  byCategory: Array<{
    categoryId: string;
    categoryName: string;
    amount: number;
    count: number;
  }>;
}

export const expenseApi = {
  categories: () => api.get<ApiExpenseCategory[]>("/expenses/categories"),
  createCategory: (body: {
    name: string;
    description?: string | undefined;
    isActive?: boolean | undefined;
  }) => api.post<ApiExpenseCategory>("/expenses/categories", body),
  updateCategory: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiExpenseCategory>(`/expenses/categories/${id}`, body),
  list: async (
    query: {
      from?: string | undefined;
      to?: string | undefined;
      search?: string | undefined;
      categoryId?: string | undefined;
    } = {},
  ) => {
    const result = await api.page<ApiExpense>("/expenses", query);
    return {
      ...result,
      meta: result.meta
        ? {
            ...result.meta,
            totalAmount: (result.meta as { totalAmount?: number }).totalAmount ?? 0,
          }
        : undefined,
    };
  },
  create: (body: Record<string, unknown>) => api.post<ApiExpense>("/expenses", body),
  update: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiExpense>(`/expenses/${id}`, body),
  remove: (id: string) => api.delete<{ deleted?: boolean }>(`/expenses/${id}`),
  summary: (query: { from?: string | undefined; to?: string | undefined } = {}) =>
    api.get<ApiExpenseSummary>("/expenses/summary", query),
};

export const userApi = {
  list: () => fetchAllPages<ApiStaffUser>("/users", { status: "all" }),
  create: (body: { name: string; email: string; password: string; roleKey: string }) =>
    api.post<ApiStaffUser>("/users", body),
  update: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiStaffUser>(`/users/${id}`, body),
  remove: (id: string) => api.delete<{ deactivated?: boolean }>(`/users/${id}`),
  resetPassword: (id: string, newPassword: string) =>
    api.post<{ reset: boolean }>(`/users/${id}/reset-password`, { newPassword }),
  unlock: (id: string) => api.post<{ unlocked: boolean }>(`/users/${id}/unlock`),
};

export const settingsApi = {
  get: () => api.get<ApiSettings>("/settings"),
  update: (body: Record<string, unknown>) => api.patch<ApiSettings>("/settings", body),
};

export const auditApi = {
  list: () => fetchAllPages<AuditLogItem>("/audit-logs"),
};

export const invoiceApi = {
  list: () => fetchAllPages<ApiInvoice>("/invoices"),
  upload: (file: File, supplierId: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("supplierId", supplierId);
    return api.post<ApiInvoice>("/invoices/upload", form);
  },
  get: (id: string) => api.get<ApiInvoice>(`/invoices/${id}`),
  process: (id: string) =>
    api.post<{ invoice: ApiInvoice; warning?: string }>(`/invoices/${id}/process`),
  updateItems: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiInvoice>(`/invoices/${id}/items`, body),
  verify: (id: string) => api.post<ApiInvoice>(`/invoices/${id}/verify`),
  post: (id: string) => api.post<ApiInvoice>(`/invoices/${id}/post`),
};

export type MedicineCategoryName = MedicineCategory;

// ---------------------------------------------------------------------------
// Medicine Scanner
// ---------------------------------------------------------------------------

export interface ScannerParsedBarcode {
  kind: "GS1" | "GTIN" | "URL" | "TEXT";
  raw: string;
  symbology?: string;
  gtin?: string;
  gtinCheckDigitValid?: boolean;
  batch?: string;
  serial?: string;
  productionDate?: { ai: string; iso: string };
  packagingDate?: { ai: string; iso: string };
  bestBefore?: { ai: string; iso: string };
  expiryDate?: { ai: string; iso: string };
  ai: Record<string, string>;
  warnings: string[];
}

export interface ScannerExternalProduct {
  gtin: string;
  name?: string;
  genericName?: string;
  brand?: string;
  strength?: string;
  dosageForm?: string;
  activeIngredient?: string;
  manufacturer?: string;
  packSize?: string;
  description?: string;
  imageUrl?: string;
  registrationNumber?: string;
}

export interface ScannerLookupResult {
  scanEventId: string;
  parsed: ScannerParsedBarcode;
  match:
    | {
        type: "existing";
        source: "internal";
        medicine: ApiMedicine;
      }
    | {
        type: "external";
        source: string;
        confidence: "external";
        product: ScannerExternalProduct;
      }
    | {
        type: "none";
        reason?: string;
        message?: string;
      };
}

export interface ScannerConfirmPayload {
  scanEventId?: string | undefined;
  medicineId?: string | undefined;
  medicine?:
    | {
        name: string;
        genericFormula: string;
        categoryId: string;
        brandName?: string | undefined;
        manufacturer?: string | undefined;
        barcode?: string | undefined;
        gtin?: string | undefined;
        strength?: string | undefined;
        activeIngredient?: string | undefined;
        registrationNumber?: string | undefined;
        description?: string | undefined;
        dosage?: string | undefined;
        packSize?: string | undefined;
        unitType?: string | undefined;
        minStockThreshold?: number | undefined;
        defaultPurchasePrice?: number | undefined;
        defaultMrp?: number | undefined;
      }
    | undefined;
  supplierId?: string | undefined;
  batch: {
    batchNumber: string;
    mfgDate?: string | undefined;
    expiryDate: string;
    quantity: number;
    purchasePrice: number;
    mrp: number;
    serialNumber?: string | undefined;
    location?: string | undefined;
  };
  reason?: string | undefined;
}

export interface ScannerHistoryEvent {
  id: string;
  createdAt: string;
  userName: string;
  symbology: string | null;
  rawPayload: string;
  gtin: string | null;
  parsedFields: Record<string, unknown> | null;
  lookupSource: string | null;
  status: string;
  error: string | null;
  matchedMedicine: { id: string; name: string } | null;
  medicine: { id: string; name: string } | null;
  confirmedAt: string | null;
}

export const scannerApi = {
  lookup: (payload: string, symbology?: string) =>
    api.post<ScannerLookupResult>("/scanner/lookup", { payload, symbology }),
  confirm: (body: ScannerConfirmPayload) =>
    api.post<{ batch: unknown; medicine: unknown }>("/scanner/confirm", body),
  history: (limit = 50) =>
    api.get<{ events: ScannerHistoryEvent[] }>(`/scanner/history?limit=${limit}`),
};
