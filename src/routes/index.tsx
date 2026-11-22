import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Shield, UserCheck, Plus, Lock } from "lucide-react";

// Types
import type {
  Role,
  Medicine,
  CategoryInfo,
  Supplier,
  PurchaseOrder,
  Customer,
  SaleTransaction,
  CustomerReturn,
  SupplierReturn,
  AuditLogItem,
  PharmacySettings,
} from "@/types/pharmacy";

// Mock Data
import {
  initialMedicines,
  initialCategories,
  initialSuppliers,
  initialPurchaseOrders,
  initialCustomers,
  initialSales,
  initialCustomerReturns,
  initialSupplierReturns,
  initialAuditLogs,
  defaultPharmacySettings,
} from "@/data/mockPharmacyData";

// Landing Components
import { LandingPage } from "@/components/landing/LandingPage";

// ERP Shell & Views
import { ErpShell } from "@/components/erp/ErpShell";
import { DashboardView } from "@/components/erp/views/DashboardView";
import { InventoryView } from "@/components/erp/views/InventoryView";
import { CategoriesView } from "@/components/erp/views/CategoriesView";
import { BatchManagementView } from "@/components/erp/views/BatchManagementView";
import { ManualStockEntryView } from "@/components/erp/views/ManualStockEntryView";
import { AiInvoiceUploadView } from "@/components/erp/views/AiInvoiceUploadView";
import { PurchaseOrdersView } from "@/components/erp/views/PurchaseOrdersView";
import { SupplierManagementView } from "@/components/erp/views/SupplierManagementView";
import { PointOfSaleView } from "@/components/erp/views/PointOfSaleView";
import { SalesHistoryView } from "@/components/erp/views/SalesHistoryView";
import { CustomerManagementView } from "@/components/erp/views/CustomerManagementView";
import { CustomerReturnsView } from "@/components/erp/views/CustomerReturnsView";
import { SupplierReturnsView } from "@/components/erp/views/SupplierReturnsView";
import { AlertsCenterView } from "@/components/erp/views/AlertsCenterView";
import { ExpiryManagementView } from "@/components/erp/views/ExpiryManagementView";
import { LowStockView } from "@/components/erp/views/LowStockView";
import { ReportsView } from "@/components/erp/views/ReportsView";
import { UserManagementView } from "@/components/erp/views/UserManagementView";
import { SettingsView } from "@/components/erp/views/SettingsView";
import { AuditLogsView } from "@/components/erp/views/AuditLogsView";
import { LoginModal } from "@/components/auth/LoginModal";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MediFlow ERP | Smarter Pharmacy Management. Simplified." },
      {
        name: "description",
        content:
          "Manage medicines, inventory, supplier procurement, batch expiry, billing and daily pharmacy operations from one intelligent platform.",
      },
      { property: "og:title", content: "MediFlow ERP | Pharmacy Management Platform" },
      {
        property: "og:description",
        content:
          "Manage medicines, inventory, supplier procurement, batch expiry, billing and daily pharmacy operations.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  // Navigation mode: "public" website or "erp" internal system
  const [viewMode, setViewMode] = useState<"public" | "erp">("public");
  const [activeErpView, setActiveErpView] = useState<string>("dashboard");
  const [userRole, setUserRole] = useState<Role>("admin");
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // Centralized State
  const [medicines, setMedicines] = useState<Medicine[]>(initialMedicines);
  const [categories, setCategories] = useState<CategoryInfo[]>(initialCategories);
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSuppliers);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(initialPurchaseOrders);
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers);
  const [sales, setSales] = useState<SaleTransaction[]>(initialSales);
  const [customerReturns, setCustomerReturns] = useState<CustomerReturn[]>(initialCustomerReturns);
  const [supplierReturns, setSupplierReturns] = useState<SupplierReturn[]>(initialSupplierReturns);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(initialAuditLogs);
  const [pharmacySettings, setPharmacySettings] =
    useState<PharmacySettings>(defaultPharmacySettings);

  // Parse URL hash or query params on load if provided
  useEffect(() => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash.replace("#", "");
      if (hash.startsWith("app")) {
        const view = hash.replace("app/", "").replace("app", "") || "dashboard";
        setViewMode("erp");
        setActiveErpView(view);
      }
    }
  }, []);

  // Handlers
  const handleOpenErp = (targetView = "dashboard") => {
    setViewMode("erp");
    setActiveErpView(targetView);
    if (typeof window !== "undefined") {
      window.location.hash = `app/${targetView}`;
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleGoToPublic = () => {
    setViewMode("public");
    if (typeof window !== "undefined") {
      window.location.hash = "";
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleRoleChange = (newRole: Role) => {
    setUserRole(newRole);
    if (newRole === "cashier") {
      // If currently on an administrative view, redirect to POS
      if (
        [
          "dashboard",
          "categories",
          "stock-entry",
          "ai-invoice",
          "purchase-orders",
          "suppliers",
          "supplier-returns",
          "alerts",
          "expiry",
          "low-stock",
          "reports-sales",
          "users",
          "settings",
          "audit-logs",
        ].includes(activeErpView)
      ) {
        setActiveErpView("pos");
      }
    }
  };

  // State mutators with audit logging
  const handleAddMedicine = (newMedPartial: Partial<Medicine>) => {
    const newMed: Medicine = {
      id: `med-${Date.now()}`,
      name: newMedPartial.name || "Unnamed Medicine",
      genericFormula: newMedPartial.genericFormula || "Generic Formulation",
      category: newMedPartial.category || "Tablets",
      manufacturer: newMedPartial.manufacturer || "Generic Pharma",
      barcode: newMedPartial.barcode || `8964${Math.floor(10000000 + Math.random() * 90000000)}`,
      dosage: newMedPartial.dosage || "Standard",
      totalStock: newMedPartial.totalStock || 100,
      minThreshold: newMedPartial.minThreshold || 40,
      reorderLevel: newMedPartial.reorderLevel || 60,
      purchasePrice: newMedPartial.purchasePrice || 25,
      mrp: newMedPartial.mrp || 35,
      status: "In Stock",
      batches: newMedPartial.batches || [],
    };
    setMedicines([newMed, ...medicines]);
    logAudit("New Medicine SKU Created", "Medicines", newMed.id, `Created ${newMed.name}`);
  };

  const handleEditMedicine = (updatedMed: Medicine) => {
    setMedicines(medicines.map((m) => (m.id === updatedMed.id ? updatedMed : m)));
    logAudit(
      "Medicine SKU Modified",
      "Medicines",
      updatedMed.id,
      `Updated details for ${updatedMed.name}`,
    );
  };

  const handleDeleteMedicine = (id: string) => {
    const med = medicines.find((m) => m.id === id);
    setMedicines(medicines.filter((m) => m.id !== id));
    if (med) {
      logAudit("Medicine SKU Deleted", "Medicines", id, `Removed ${med.name} from catalogue`);
    }
  };

  const handleAddCategory = (newCat: CategoryInfo) => {
    setCategories([...categories, newCat]);
    logAudit("New Dosage Category Created", "Categories", newCat.id, `Created ${newCat.name}`);
  };

  const handleAddPo = (newPo: PurchaseOrder) => {
    setPurchaseOrders([newPo, ...purchaseOrders]);
    logAudit(
      "Purchase Order Dispatched",
      "Procurement",
      newPo.poNumber,
      `Ordered from ${newPo.supplierName}`,
    );
  };

  const handleAddSupplier = (newSup: Supplier) => {
    setSuppliers([...suppliers, newSup]);
    logAudit("Distributor Profile Registered", "Suppliers", newSup.id, `Registered ${newSup.name}`);
  };

  const handleCompleteSale = (newSale: SaleTransaction) => {
    setSales([newSale, ...sales]);
    // Deduct stock in real-time from medicines
    setMedicines((prev) =>
      prev.map((med) => {
        const saleItem = newSale.items.find(
          (it) => it.medicineName.toLowerCase() === med.name.toLowerCase(),
        );
        if (saleItem) {
          const newTotal = Math.max(0, med.totalStock - saleItem.quantity);
          return {
            ...med,
            totalStock: newTotal,
            status: newTotal <= med.minThreshold ? "Low Stock" : "In Stock",
            batches: med.batches.map((b) =>
              b.batchNumber === saleItem.batchNumber
                ? { ...b, availableQty: Math.max(0, b.availableQty - saleItem.quantity) }
                : b,
            ),
          };
        }
        return med;
      }),
    );
    logAudit(
      "Counter Billing Finalized",
      "Point of Sale",
      newSale.invoiceNumber,
      `Sale of Rs. ${newSale.netTotal.toLocaleString()}`,
    );
  };

  const handleAddCustomer = (newCust: Customer) => {
    setCustomers([...customers, newCust]);
    logAudit("Patient Registered", "Customers", newCust.id, `Created ${newCust.name}`);
  };

  const handleAddCustomerReturn = (newRet: CustomerReturn) => {
    setCustomerReturns([newRet, ...customerReturns]);
    logAudit(
      "Customer Return Processed",
      "Customer Returns",
      newRet.returnNumber,
      `Refunded Rs. ${newRet.totalRefund}`,
    );
  };

  const handleAddSupplierReturn = (newRet: SupplierReturn) => {
    setSupplierReturns([newRet, ...supplierReturns]);
    logAudit(
      "Distributor Debit Note Issued",
      "Supplier Returns",
      newRet.debitNoteNumber,
      `Claim of Rs. ${newRet.totalAmount}`,
    );
  };

  const logAudit = (activity: string, module: string, referenceId: string, details: string) => {
    const newLog: AuditLogItem = {
      id: `log-${Date.now()}`,
      activity,
      user: userRole === "admin" ? "Dr. Pharmacist" : "S. Khan",
      role: userRole,
      module,
      timestamp: "Today, Just now",
      referenceId,
      status: "Success",
      details,
    };
    setAuditLogs([newLog, ...auditLogs]);
  };

  // Render view
  return (
    <>
      {viewMode === "public" ? (
        <LandingPage onOpenApp={handleOpenErp} onOpenLogin={() => setIsLoginModalOpen(true)} />
      ) : (
        <ErpShell
          currentRole={userRole}
          onRoleChange={handleRoleChange}
          activeView={activeErpView}
          onViewChange={(view) => {
            setActiveErpView(view);
            if (typeof window !== "undefined") {
              window.location.hash = `app/${view}`;
            }
          }}
          onGoToPublic={handleGoToPublic}
          medicines={medicines}
        >
          {/* Active View Switcher */}
          {activeErpView === "dashboard" && (
            <DashboardView
              onNavigateView={(v) => {
                setActiveErpView(v);
                if (typeof window !== "undefined") window.location.hash = `app/${v}`;
              }}
              medicines={medicines}
              purchaseOrders={purchaseOrders}
              sales={sales}
            />
          )}

          {activeErpView === "inventory" && (
            <InventoryView
              medicines={medicines}
              onAddMedicine={handleAddMedicine}
              onEditMedicine={handleEditMedicine}
              onDeleteMedicine={handleDeleteMedicine}
              userRole={userRole}
            />
          )}

          {activeErpView === "categories" && (
            <CategoriesView
              categories={categories}
              onAddCategory={handleAddCategory}
              onEditCategory={(c) =>
                setCategories(categories.map((it) => (it.id === c.id ? c : it)))
              }
              onDeleteCategory={(id) => setCategories(categories.filter((c) => c.id !== id))}
              userRole={userRole}
            />
          )}

          {activeErpView === "batches" && (
            <BatchManagementView
              medicines={medicines}
              onOpenManualEntry={() => setActiveErpView("stock-entry")}
            />
          )}

          {activeErpView === "stock-entry" && (
            <ManualStockEntryView
              medicines={medicines}
              suppliers={suppliers}
              onStockAdded={(data) => {
                logAudit(
                  "Manual Goods Inward",
                  "Inventory",
                  data.batchNumber,
                  `Inward ${data.quantity} units`,
                );
              }}
            />
          )}

          {activeErpView === "ai-invoice" && <AiInvoiceUploadView />}

          {activeErpView === "purchase-orders" && (
            <PurchaseOrdersView
              purchaseOrders={purchaseOrders}
              suppliers={suppliers}
              onAddPo={handleAddPo}
              userRole={userRole}
            />
          )}

          {activeErpView === "suppliers" && (
            <SupplierManagementView
              suppliers={suppliers}
              onAddSupplier={handleAddSupplier}
              userRole={userRole}
            />
          )}

          {activeErpView === "pos" && (
            <PointOfSaleView
              medicines={medicines}
              customers={customers}
              onCompleteSale={handleCompleteSale}
              cashierName={userRole === "admin" ? "Dr. Pharmacist" : "S. Khan"}
            />
          )}

          {activeErpView === "sales" && <SalesHistoryView sales={sales} />}

          {activeErpView === "customers" && (
            <CustomerManagementView customers={customers} onAddCustomer={handleAddCustomer} />
          )}

          {activeErpView === "customer-returns" && (
            <CustomerReturnsView
              sales={sales}
              customerReturns={customerReturns}
              onAddReturn={handleAddCustomerReturn}
              cashierName={userRole === "admin" ? "Dr. Pharmacist" : "S. Khan"}
            />
          )}

          {activeErpView === "supplier-returns" && (
            <SupplierReturnsView
              supplierReturns={supplierReturns}
              suppliers={suppliers}
              medicines={medicines}
              onAddSupplierReturn={handleAddSupplierReturn}
              userRole={userRole}
            />
          )}

          {activeErpView === "alerts" && (
            <AlertsCenterView
              medicines={medicines}
              onOpenPoCreate={() => setActiveErpView("purchase-orders")}
            />
          )}

          {activeErpView === "expiry" && <ExpiryManagementView medicines={medicines} />}

          {activeErpView === "low-stock" && (
            <LowStockView
              medicines={medicines}
              onOpenPoCreate={() => setActiveErpView("purchase-orders")}
            />
          )}

          {(activeErpView === "reports-sales" ||
            activeErpView === "reports-purchases" ||
            activeErpView === "reports-pnl" ||
            activeErpView === "reports-inventory") && (
            <ReportsView
              initialTab={
                activeErpView === "reports-purchases"
                  ? "purchases"
                  : activeErpView === "reports-pnl"
                    ? "pnl"
                    : activeErpView === "reports-inventory"
                      ? "inventory"
                      : "sales"
              }
            />
          )}

          {activeErpView === "users" && (
            <UserManagementView currentRole={userRole} onRoleSwitch={handleRoleChange} />
          )}

          {activeErpView === "settings" && (
            <SettingsView
              settings={pharmacySettings}
              onUpdateSettings={(newSet) => {
                setPharmacySettings(newSet);
                logAudit(
                  "Settings Configuration Updated",
                  "Settings",
                  "SYS-CFG",
                  "Saved regulatory settings",
                );
              }}
            />
          )}

          {activeErpView === "audit-logs" && <AuditLogsView logs={auditLogs} />}
        </ErpShell>
      )}

      {/* Enterprise Dual Staff Login Modal (Admin & Cashier) */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLogin={(role, initialView) => {
          setUserRole(role);
          handleOpenErp(initialView);
          if (role === "admin") {
            toast.success("Welcome, Dr. Sarah Khan! Signed into Administrator Portal.");
          } else {
            toast.success("Terminal #1 Active: Signed in as Bilal Ahmed (Cashier).");
          }
        }}
      />

      <Toaster position="bottom-right" />
    </>
  );
}
