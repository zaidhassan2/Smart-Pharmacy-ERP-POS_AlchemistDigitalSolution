import type {
  Alert,
  AlertStatus,
  AlertType,
  BatchStatus,
  Category,
  Customer,
  CustomerReturn,
  CustomerReturnItem,
  DebitNote,
  Medicine,
  MedicineBatch,
  PaymentMethod,
  PurchaseOrder,
  PurchaseOrderItem,
  Sale,
  SaleBatchAllocation,
  SaleItem,
  SaleStatus,
  Supplier,
  SupplierReturn,
  SupplierReturnItem,
} from "@prisma/client";
import { daysBetween, formatDateLabel, dateOnlyToIso } from "../lib/dates.js";

const money = (value: { toString(): string } | number | string): number =>
  Math.round(Number(value.toString()) * 100) / 100;

export const CATEGORY_VISUALS: Record<string, { color: string; iconName: string }> = {
  Tablets: { color: "var(--brand-blue)", iconName: "Pill" },
  Capsules: { color: "var(--cyan-bright)", iconName: "Pill" },
  Syrups: { color: "var(--success)", iconName: "FlaskConical" },
  Injections: { color: "var(--warning)", iconName: "Syringe" },
  Drops: { color: "#0284c7", iconName: "Droplet" },
  Ointments: { color: "#8b5cf6", iconName: "Sparkles" },
  Creams: { color: "#ec4899", iconName: "Sparkles" },
  "Surgical & Devices": { color: "#14b8a6", iconName: "Stethoscope" },
  Nutraceuticals: { color: "#eab308", iconName: "HeartPulse" },
  "Medical Supplies": { color: "#64748b", iconName: "PackageCheck" },
};

export interface MedicineWithBatches extends Medicine {
  category: Category;
  batches: Array<MedicineBatch & { supplier?: Supplier | null }>;
}

export interface PresentOptions {
  today: Date;
  expiryLeadDays: number;
}

export function batchStatusLabel(
  batch: MedicineBatch,
  today: Date,
  expiryLeadDays: number,
): "Active" | "Expiring Soon" | "Expired" | "Depleted" | "Quarantined" {
  if (batch.status === "QUARANTINED" || batch.status === "DAMAGED") return "Quarantined";
  if (batch.status === "EXPIRED" || batch.expiryDate.getTime() <= today.getTime()) return "Expired";
  if (batch.currentQty <= 0) return "Depleted";
  if (daysBetween(today, batch.expiryDate) <= expiryLeadDays) return "Expiring Soon";
  return "Active";
}

export function presentBatch(
  batch: MedicineBatch & { supplier?: Supplier | null; medicine?: Medicine },
  options: PresentOptions,
) {
  return {
    id: batch.id,
    batchNumber: batch.batchNumber,
    medicineId: batch.medicineId,
    medicineName: batch.medicine?.name ?? "",
    supplierId: batch.supplierId,
    supplier: batch.supplier?.name ?? "—",
    mfgDate: batch.mfgDate ? formatDateLabel(batch.mfgDate) : "",
    mfgDateIso: batch.mfgDate ? dateOnlyToIso(batch.mfgDate) : null,
    expiryDate: formatDateLabel(batch.expiryDate),
    expiryDateIso: dateOnlyToIso(batch.expiryDate),
    daysToExpiry: daysBetween(options.today, batch.expiryDate),
    receivedQty: batch.receivedQty,
    availableQty: batch.currentQty,
    purchasePrice: money(batch.purchasePrice),
    mrp: money(batch.mrp),
    status: batchStatusLabel(batch, options.today, options.expiryLeadDays),
    rawStatus: batch.status as BatchStatus,
    location: batch.location ?? "",
    sourceBatchId: batch.sourceBatchId,
  };
}

export function presentMedicine(medicine: MedicineWithBatches, options: PresentOptions) {
  const saleable = medicine.batches.filter(
    (batch) =>
      batch.status === "ACTIVE" &&
      batch.currentQty > 0 &&
      batch.expiryDate.getTime() > options.today.getTime(),
  );
  const totalStock = saleable.reduce((sum, batch) => sum + batch.currentQty, 0);
  const hasExpiring = saleable.some(
    (batch) => daysBetween(options.today, batch.expiryDate) <= options.expiryLeadDays,
  );
  const minThreshold = medicine.minStockThreshold ?? 0;

  let status: "In Stock" | "Low Stock" | "Out of Stock" | "Expiring Soon" = "In Stock";
  if (totalStock <= 0) status = "Out of Stock";
  else if (totalStock <= minThreshold) status = "Low Stock";
  else if (hasExpiring) status = "Expiring Soon";

  const latestBatch = [...medicine.batches].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  )[0];

  return {
    id: medicine.id,
    name: medicine.name,
    genericFormula: medicine.genericFormula,
    brandName: medicine.brandName ?? "",
    category: medicine.category.name,
    categoryId: medicine.categoryId,
    manufacturer: medicine.manufacturer ?? "",
    barcode: medicine.barcode ?? "",
    description: medicine.description ?? "",
    dosage: medicine.dosage ?? "",
    unitType: medicine.unitType,
    packSize: medicine.packSize ?? "",
    totalStock,
    minThreshold,
    reorderLevel: minThreshold * 2,
    purchasePrice: money(medicine.defaultPurchasePrice ?? latestBatch?.purchasePrice ?? 0),
    mrp: money(medicine.defaultMrp ?? latestBatch?.mrp ?? 0),
    expiryAlertDays: medicine.expiryAlertDays,
    isActive: medicine.isActive,
    status,
    batches: medicine.batches.map((batch) =>
      presentBatch({ ...batch, medicine }, options),
    ),
    createdAt: medicine.createdAt.toISOString(),
    updatedAt: medicine.updatedAt.toISOString(),
  };
}

export function presentCategory(
  category: Category & { medicines?: Array<{ id: string }>; totalStock?: number },
) {
  const visual = CATEGORY_VISUALS[category.name] ?? {
    color: category.color ?? "#64748b",
    iconName: category.icon ?? "Pill",
  };
  return {
    id: category.id,
    name: category.name,
    description: category.description ?? "",
    medicineCount: category.medicines?.length ?? 0,
    totalStock: category.totalStock ?? 0,
    status: category.isActive ? "Active" : "Archived",
    isActive: category.isActive,
    color: category.color ?? visual.color,
    iconName: category.icon ?? visual.iconName,
  };
}

export function presentSupplier(
  supplier: Supplier & {
    _count?: { purchaseOrders: number };
    purchaseOrders?: Array<{ totalAmount: unknown }>;
    outstandingBalance?: number;
  },
) {
  return {
    id: supplier.id,
    name: supplier.name,
    contactPerson: supplier.contactPerson ?? "",
    phone: supplier.phone ?? "",
    email: supplier.email ?? "",
    address: supplier.address ?? "",
    city: supplier.city ?? "",
    ntn: supplier.ntn ?? "",
    notes: supplier.notes ?? "",
    totalOrders: supplier._count?.purchaseOrders ?? supplier.purchaseOrders?.length ?? 0,
    outstandingBalance: supplier.outstandingBalance ?? 0,
    status: supplier.isActive ? "Active" : "Inactive",
    isActive: supplier.isActive,
  };
}

const PO_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  ORDERED: "Ordered",
  PARTIALLY_RECEIVED: "Partially Received",
  RECEIVED: "Received",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function presentPurchaseOrder(
  po: PurchaseOrder & {
    supplier: Supplier;
    items: Array<PurchaseOrderItem & { medicine: Medicine & { category: Category } }>;
    receipts?: Array<{ id: string; receiptNumber: string; receivedAt: Date }>;
    createdBy?: { name: string } | null;
  },
) {
  return {
    id: po.id,
    poNumber: po.poNumber,
    supplierId: po.supplierId,
    supplierName: po.supplier.name,
    orderDate: formatDateLabel(po.orderDate),
    orderDateIso: dateOnlyToIso(po.orderDate),
    expectedDelivery: po.expectedDeliveryDate
      ? formatDateLabel(po.expectedDeliveryDate)
      : "",
    expectedDeliveryIso: po.expectedDeliveryDate
      ? dateOnlyToIso(po.expectedDeliveryDate)
      : null,
    totalAmount: money(po.totalAmount),
    status: PO_STATUS_LABELS[po.status] ?? po.status,
    rawStatus: po.status,
    notes: po.notes ?? "",
    createdBy: po.createdBy?.name ?? "",
    submittedAt: po.submittedAt?.toISOString() ?? null,
    completedAt: po.completedAt?.toISOString() ?? null,
    receipts: (po.receipts ?? []).map((receipt) => ({
      id: receipt.id,
      receiptNumber: receipt.receiptNumber,
      receivedAt: receipt.receivedAt.toISOString(),
    })),
    items: po.items.map((item) => ({
      id: item.id,
      medicineId: item.medicineId,
      medicineName: item.medicine.name,
      category: item.medicine.category.name,
      orderedQty: item.orderedQty,
      receivedQty: item.receivedQty,
      outstandingQty: Math.max(0, item.orderedQty - item.receivedQty),
      unitPrice: money(item.unitPrice),
      totalPrice: money(item.lineTotal),
    })),
  };
}

export function presentCustomer(
  customer: Customer & {
    _count?: { sales: number };
    sales?: Array<{ grandTotal: unknown; createdAt: Date }>;
    totalPurchases?: number;
  },
) {
  const totalPurchases =
    customer.totalPurchases ??
    customer.sales?.reduce((sum, sale) => sum + Number(sale.grandTotal), 0) ??
    0;
  const lastSale = customer.sales?.[0];
  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone ?? "",
    email: customer.email ?? "",
    address: customer.address ?? "",
    type: customer.isWalkIn ? "Walk-in" : "Regular",
    totalPurchases: Math.round(totalPurchases * 100) / 100,
    totalOrdersCount: customer._count?.sales ?? customer.sales?.length ?? 0,
    lastVisit: lastSale
      ? lastSale.createdAt.toISOString()
      : "No purchases yet",
    isWalkIn: customer.isWalkIn,
  };
}

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  CARD: "Credit Card",
  BANK_TRANSFER: "Online Transfer",
  OTHER: "Other",
};

const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  COMPLETED: "Paid",
  PARTIALLY_RETURNED: "Partially Returned",
  RETURNED: "Refunded",
  REVERSED: "Refunded",
};

export function presentSale(
  sale: Sale & {
    customer?: Customer | null;
    cashier?: { name: string } | null;
    items: Array<
      SaleItem & {
        medicine: Medicine;
        allocations: Array<SaleBatchAllocation & { batch: MedicineBatch }>;
      }
    >;
    payments?: Array<{ method: PaymentMethod; amount: unknown }>;
  },
) {
  const paymentMethod =
    sale.payments?.[0]?.method ?? (sale.paymentStatus === "REFUNDED" ? "CASH" : "CASH");
  return {
    id: sale.id,
    invoiceNumber: sale.invoiceNumber,
    customerId: sale.customerId ?? "walk-in",
    customerName: sale.customer?.name ?? "Walk-in Patient",
    cashierName: sale.cashier?.name ?? "",
    timestamp: sale.createdAt.toISOString(),
    items: sale.items.map((item) => ({
      id: item.id,
      medicineId: item.medicineId,
      medicineName: item.medicine.name,
      batchNumber: item.allocations.map((allocation) => allocation.batch.batchNumber).join(", "),
      allocations: item.allocations.map((allocation) => ({
        id: allocation.id,
        batchId: allocation.batchId,
        batchNumber: allocation.batch.batchNumber,
        quantity: allocation.quantity,
        unitCost: money(allocation.unitCost),
        unitPrice: money(allocation.unitPrice),
        returnedQty: allocation.returnedQty,
      })),
      quantity: item.quantity,
      returnedQty: item.returnedQty,
      unitPrice: money(item.unitPrice),
      discount: money(item.discount),
      tax: money(item.tax),
      subtotal: money(item.lineTotal),
    })),
    subtotal: money(sale.subtotal),
    discount: money(sale.discount),
    tax: money(sale.tax),
    netTotal: money(sale.grandTotal),
    amountPaid: money(sale.amountPaid),
    change: money(sale.changeDue),
    refundedTotal: money(sale.refundedTotal),
    paymentMethod: PAYMENT_METHOD_LABELS[paymentMethod] ?? "Cash",
    rawPaymentMethod: paymentMethod,
    status: SALE_STATUS_LABELS[sale.status] ?? "Paid",
    rawStatus: sale.status,
  };
}

const CUSTOMER_RETURN_STATUS: Record<string, string> = {
  PENDING_INSPECTION: "Pending Inspection",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  REFUNDED: "Refunded",
};

const REASON_LABELS: Record<string, string> = {
  WRONG_MEDICINE: "Wrong Medicine",
  DAMAGED_PACKAGING: "Damaged Packaging",
  CUSTOMER_CHANGED_MIND: "Customer Changed Mind",
  QUALITY_ISSUE: "Product Quality Issue",
  OTHER: "Other",
};

export function presentCustomerReturn(
  record: CustomerReturn & {
    sale: Sale;
    customer?: Customer | null;
    processedBy?: { name: string } | null;
    items: Array<
      CustomerReturnItem & {
        saleItem: SaleItem & { medicine: Medicine };
        batch?: MedicineBatch | null;
      }
    >;
    refund?: { amount: unknown; method: PaymentMethod } | null;
  },
) {
  return {
    id: record.id,
    returnNumber: record.returnNumber,
    originalInvoice: record.sale.invoiceNumber,
    saleId: record.saleId,
    customerName: record.customer?.name ?? record.sale.customerId ?? "Walk-in Patient",
    returnDate: record.createdAt.toISOString(),
    reason: record.reason,
    status: CUSTOMER_RETURN_STATUS[record.status] ?? record.status,
    rawStatus: record.status,
    totalRefund: money(record.totalRefund),
    processedBy: record.processedBy?.name ?? "",
    refund: record.refund
      ? { amount: money(record.refund.amount as { toString(): string }), method: record.refund.method }
      : null,
    items: record.items.map((item) => ({
      id: item.id,
      medicineName: item.saleItem.medicine.name,
      medicineId: item.saleItem.medicineId,
      batchNumber: item.batch?.batchNumber ?? "",
      batchId: item.batchId,
      returnQty: item.quantity,
      unitRefund: money(item.unitRefund),
      totalRefund: money(item.totalRefund),
      reason: REASON_LABELS[item.reason] ?? item.reason,
      disposition: item.disposition,
      quarantineBatchId: item.quarantineBatchId,
    })),
  };
}

const SUPPLIER_RETURN_STATUS: Record<string, string> = {
  DRAFT: "Pending Distributor Credit",
  CONFIRMED: "Pending Distributor Credit",
  CREDITED: "Credit Received",
  SETTLED: "Settled",
};

const SUPPLIER_RETURN_REASON: Record<string, string> = {
  EXPIRED: "Expired",
  NEAR_EXPIRY: "Near Expiry",
  DAMAGED: "Damaged",
  DEFECTIVE: "Defective",
  RECALL: "Recall",
  OTHER: "Other",
};

export function presentSupplierReturn(
  record: SupplierReturn & {
    supplier: Supplier;
    processedBy?: { name: string } | null;
    items: Array<SupplierReturnItem & { medicine: Medicine; batch: MedicineBatch }>;
    debitNote?: DebitNote | null;
  },
) {
  return {
    id: record.id,
    returnNumber: record.returnNumber,
    debitNoteNumber: record.debitNote?.debitNoteNumber ?? "",
    supplierId: record.supplierId,
    supplierName: record.supplier.name,
    returnDate: record.createdAt.toISOString(),
    reason: SUPPLIER_RETURN_REASON[record.reason] ?? record.reason,
    status: SUPPLIER_RETURN_STATUS[record.status] ?? record.status,
    rawStatus: record.status,
    totalAmount: money(record.totalAmount),
    processedBy: record.processedBy?.name ?? "",
    items: record.items.map((item) => ({
      id: item.id,
      medicineName: item.medicine.name,
      medicineId: item.medicineId,
      batchNumber: item.batch.batchNumber,
      batchId: item.batchId,
      quantity: item.quantity,
      purchasePrice: money(item.purchasePrice),
      totalAmount: money(item.totalAmount),
      reason: SUPPLIER_RETURN_REASON[item.reason] ?? item.reason,
    })),
  };
}

const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  EXPIRED: "Expired",
  EXPIRING_SOON: "Expiring",
  LOW_STOCK: "LowStock",
  STOCK_DISCREPANCY: "StockDiscrepancy",
  PROCESSING_FAILURE: "ProcessingFailure",
};

export function presentAlert(
  alert: Alert & {
    medicine?: (Medicine & { category?: Category | null }) | null;
    batch?: MedicineBatch | null;
  },
) {
  return {
    id: alert.id,
    type: alert.type,
    typeLabel: ALERT_TYPE_LABELS[alert.type],
    severity: alert.severity,
    status: alert.status as AlertStatus,
    medicineId: alert.medicineId,
    medicineName: alert.medicine?.name ?? null,
    category: alert.medicine?.category?.name ?? null,
    batchId: alert.batchId,
    batchNumber: alert.batch?.batchNumber ?? null,
    expiryDate: alert.batch ? dateOnlyToIso(alert.batch.expiryDate) : null,
    quantity: alert.batch?.currentQty ?? null,
    title: alert.title,
    message: alert.message,
    metadata: alert.metadata,
    createdAt: alert.createdAt.toISOString(),
    acknowledgedAt: alert.acknowledgedAt?.toISOString() ?? null,
    resolvedAt: alert.resolvedAt?.toISOString() ?? null,
  };
}
