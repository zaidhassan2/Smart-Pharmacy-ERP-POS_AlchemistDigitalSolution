export type Role = "admin" | "cashier";

export type MedicineCategory =
  | "Tablets"
  | "Capsules"
  | "Syrups"
  | "Injections"
  | "Drops"
  | "Ointments"
  | "Creams"
  | "Surgical & Devices"
  | "Nutraceuticals"
  | "Medical Supplies";

export type BatchStatus = "Active" | "Expiring Soon" | "Expired" | "Depleted" | "Quarantined";

export interface Batch {
  batchNumber: string;
  medicineId: string;
  medicineName: string;
  category: MedicineCategory;
  supplier: string;
  mfgDate: string;
  expiryDate: string;
  daysToExpiry: number;
  receivedQty: number;
  availableQty: number;
  purchasePrice: number;
  mrp: number;
  status: BatchStatus;
  location?: string;
}

export interface Medicine {
  id: string;
  name: string;
  genericFormula: string;
  category: MedicineCategory;
  manufacturer: string;
  barcode: string;
  totalStock: number;
  minThreshold: number;
  reorderLevel: number;
  purchasePrice: number;
  mrp: number;
  batches: Batch[];
  status: "In Stock" | "Low Stock" | "Out of Stock" | "Expiring Soon";
  dosage: string;
}

export interface CategoryInfo {
  id: string;
  name: MedicineCategory;
  description: string;
  medicineCount: number;
  totalStock: number;
  status: "Active" | "Archived";
  color: string;
  iconName: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  totalOrders: number;
  outstandingBalance: number;
  status: "Active" | "Inactive";
}

export type PurchaseOrderStatus =
  "Draft" | "Ordered" | "Partially Received" | "Received" | "Completed" | "Cancelled";

export interface PurchaseOrderItem {
  medicineId: string;
  medicineName: string;
  category: MedicineCategory;
  orderedQty: number;
  receivedQty: number;
  unitPrice: number;
  totalPrice: number;
  batchNumber?: string;
  expiryDate?: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  orderDate: string;
  expectedDelivery: string;
  totalAmount: number;
  status: PurchaseOrderStatus;
  items: PurchaseOrderItem[];
  notes?: string;
  invoiceRef?: string;
}

export interface CartItem {
  medicineId: string;
  medicineName: string;
  genericFormula: string;
  category: MedicineCategory;
  dosage: string;
  selectedBatch: Batch;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxPercent: number;
  total: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  type: "Regular" | "Walk-in" | "Corporate";
  totalPurchases: number;
  totalOrdersCount: number;
  lastVisit: string;
}

export interface SaleTransaction {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  cashierName: string;
  timestamp: string;
  items: {
    medicineName: string;
    batchNumber: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
  subtotal: number;
  discount: number;
  tax: number;
  netTotal: number;
  paymentMethod: "Cash" | "Credit Card" | "Debit Card" | "Online Transfer";
  status: "Paid" | "Refunded" | "Partially Returned";
}

export interface CustomerReturn {
  id: string;
  returnNumber: string;
  originalInvoice: string;
  customerName: string;
  returnDate: string;
  items: {
    medicineName: string;
    batchNumber: string;
    returnQty: number;
    unitRefund: number;
    totalRefund: number;
    reason:
      | "Wrong Medicine"
      | "Damaged Packaging"
      | "Customer Changed Mind"
      | "Product Quality Issue"
      | "Other";
  }[];
  totalRefund: number;
  processedBy: string;
}

export interface SupplierReturn {
  id: string;
  debitNoteNumber: string;
  supplierName: string;
  returnDate: string;
  items: {
    medicineName: string;
    batchNumber: string;
    quantity: number;
    purchasePrice: number;
    totalAmount: number;
    reason: "Expired" | "Near Expiry" | "Damaged" | "Defective" | "Recall" | "Other";
  }[];
  totalAmount: number;
  status: "Pending Distributor Credit" | "Credit Received" | "Settled";
}

export interface AuditLogItem {
  id: string;
  activity: string;
  user: string;
  role: Role;
  module: string;
  timestamp: string;
  referenceId: string;
  status: "Success" | "Warning" | "Error" | "Info";
  details: string;
}

export interface PharmacySettings {
  pharmacyName: string;
  licenseNumber: string;
  ntnNumber: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  currency: string;
  taxRate: number;
  invoicePrefix: string;
  receiptFooterNote: string;
  enableThermalReceipt: boolean;
  enableFefoEnforcement: boolean;
  defaultExpiryAlertDays: number;
  globalLowStockThreshold: number;
}
