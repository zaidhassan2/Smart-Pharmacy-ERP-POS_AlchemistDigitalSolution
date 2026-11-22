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
  batches: ApiBatch[];
};

export type ApiCategory = CategoryInfo & { isActive?: boolean };
export type ApiSupplier = Supplier & { ntn?: string; notes?: string; isActive?: boolean };
export type ApiPurchaseOrder = PurchaseOrder & {
  rawStatus: string;
  createdBy?: string;
  orderDateIso?: string | null;
  expectedDeliveryIso?: string | null;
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

export interface ApiInvoice {
  id: string;
  supplierId: string;
  supplierName?: string;
  invoiceNumber?: string | null;
  invoiceDate?: string | null;
  status: string;
  totalAmount?: number;
  fileName?: string;
  fileType?: string;
  uploadedAt?: string;
  createdAt?: string;
  items?: Array<{
    id: string;
    medicineId?: string | null;
    medicineName: string;
    batchNumber: string;
    expiryDate: string;
    quantity: number;
    unitPrice: number;
    mrp: number;
    matchStatus?: string;
  }>;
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
    return result;
  },
  me: () => api.get<AuthResponse>("/auth/me"),
  logout: () => api.post<{ loggedOut: boolean }>("/auth/logout"),
  refresh: () => api.post<{ refreshed: boolean; csrfToken: string }>("/auth/refresh"),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<{ changed: boolean }>("/auth/change-password", { currentPassword, newPassword }),
};

export const catalogueApi = {
  categories: (includeArchived = false) =>
    api.get<ApiCategory[]>("/categories", { includeArchived: String(includeArchived) }),
  createCategory: (body: {
    name: string;
    description?: string;
    icon?: string;
    color?: string;
    isActive?: boolean;
  }) => api.post<ApiCategory>("/categories", body),
  updateCategory: (id: string, body: Partial<ApiCategory>) =>
    api.patch<ApiCategory>(`/categories/${id}`, body),
  deleteCategory: (id: string) => api.delete<{ archived?: boolean }>(`/categories/${id}`),

  medicines: () => fetchAllPages<ApiMedicine>("/medicines", { active: "all" }),
  createMedicine: (body: Record<string, unknown>) => api.post<ApiMedicine>("/medicines", body),
  updateMedicine: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiMedicine>(`/medicines/${id}`, body),
  deleteMedicine: (id: string) => api.delete<{ archived?: boolean }>(`/medicines/${id}`),
};

export const inventoryApi = {
  manualEntry: (body: Record<string, unknown>) =>
    api.post<{ batch: ApiBatch }>("/inventory/manual-entry", body),
  adjust: (body: { batchId: string; direction: "IN" | "OUT"; quantity: number; reason: string }) =>
    api.post<{ batch: ApiBatch }>("/inventory/adjustments", body),
  lowStock: () => api.get<unknown>("/inventory/low-stock"),
  expiry: (withinDays = 90) => api.get<unknown>("/inventory/expiry", { withinDays }),
};

export const supplierApi = {
  list: () => fetchAllPages<ApiSupplier>("/suppliers", { active: "all" }),
  create: (body: Record<string, unknown>) => api.post<ApiSupplier>("/suppliers", body),
  update: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiSupplier>(`/suppliers/${id}`, body),
  remove: (id: string) => api.delete<{ archived?: boolean }>(`/suppliers/${id}`),
};

export const purchaseOrderApi = {
  list: () => fetchAllPages<ApiPurchaseOrder>("/purchase-orders"),
  create: (body: Record<string, unknown>) => api.post<ApiPurchaseOrder>("/purchase-orders", body),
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
      discountPercent?: number;
      customerId?: string;
      paymentMethod?: string;
      amountPaid?: number;
      notes?: string;
    },
    idempotencyKey?: string,
  ) =>
    api.post<ApiSale>(
      "/pos/sales",
      body,
      idempotencyKey ? { headers: { "idempotency-key": idempotencyKey } } : {},
    ),
  sales: () => fetchAllPages<ApiSale>("/sales"),
  reverse: (id: string) => api.post<{ reversed: boolean }>(`/sales/${id}/reverse`),
};

export const customerReturnApi = {
  list: () => fetchAllPages<ApiCustomerReturn>("/customer-returns", { status: "all" }),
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
  evaluate: () => api.post<{ created: number; updated: number; resolved: number }>("/alerts/evaluate"),
  acknowledge: (id: string) => api.post<ApiAlert>(`/alerts/${id}/acknowledge`),
  resolve: (id: string) => api.post<ApiAlert>(`/alerts/${id}/resolve`),
};

export const dashboardApi = {
  overview: () => api.get<Record<string, unknown>>("/dashboard/overview"),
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
  process: (id: string) => api.post<ApiInvoice>(`/invoices/${id}/process`),
  updateItems: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiInvoice>(`/invoices/${id}/items`, body),
  verify: (id: string) => api.post<ApiInvoice>(`/invoices/${id}/verify`),
  post: (id: string) => api.post<ApiInvoice>(`/invoices/${id}/post`),
};

export type MedicineCategoryName = MedicineCategory;
