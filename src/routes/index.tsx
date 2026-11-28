import { useCallback, useEffect, useMemo, useState } from "react";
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
import { Shield, UserCheck, Plus, Lock, AlertTriangle, RefreshCw } from "lucide-react";

// Types
import type {
  Role,
  Medicine,
  MedicineCategory,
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
import {
  alertApi,
  auditApi,
  authApi,
  catalogueApi,
  customerApi,
  customerReturnApi,
  errorMessage,
  inventoryApi,
  isApiMode,
  posApi,
  purchaseOrderApi,
  settingsApi,
  supplierApi,
  supplierReturnApi,
  type ApiAlert,
  type ApiCategory,
  type ApiMedicine,
  type ApiSettings,
  type SessionUser,
} from "@/lib/api-endpoints";
import { ApiError, setCsrfToken } from "@/lib/api-client";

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
import { ResetPasswordForm } from "@/components/auth/PasswordReset";
import { BrandLogo } from "@/components/common/BrandLogo";
import { StockAdjustmentsView } from "@/components/erp/views/StockAdjustmentsView";
import { MedicineScannerView } from "@/components/erp/views/MedicineScannerView";
import { ExpensesView } from "@/components/erp/views/ExpensesView";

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

function mapSettings(settings: ApiSettings): PharmacySettings {
  return { ...defaultPharmacySettings, ...settings };
}

function toMedicine(medicine: ApiMedicine): Medicine {
  return {
    ...medicine,
    category: medicine.category as MedicineCategory,
    batches: medicine.batches.map((batch) => ({
      ...batch,
      category: medicine.category as MedicineCategory,
      medicineName: medicine.name,
    })),
  };
}

function toCategory(category: ApiCategory): CategoryInfo {
  return { ...category, name: category.name as MedicineCategory };
}

const RETURN_REASON_CODES: Record<CustomerReturn["items"][0]["reason"], string> = {
  "Wrong Medicine": "WRONG_MEDICINE",
  "Damaged Packaging": "DAMAGED_PACKAGING",
  "Customer Changed Mind": "CUSTOMER_CHANGED_MIND",
  "Product Quality Issue": "QUALITY_ISSUE",
  Other: "OTHER",
};

const PAYMENT_METHOD_CODES: Record<SaleTransaction["paymentMethod"], string> = {
  Cash: "CASH",
  "Credit Card": "CARD",
  "Debit Card": "CARD",
  "Online Transfer": "BANK_TRANSFER",
};

function Index() {
  const apiMode = isApiMode();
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
  const [alerts, setAlerts] = useState<ApiAlert[]>([]);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [apiLoading, setApiLoading] = useState(apiMode);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiBusy, setApiBusy] = useState(false);
  const [loginInitialMode, setLoginInitialMode] = useState<"login" | "forgot">("login");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);

  const can = useCallback(
    (permission: string) => !apiMode || Boolean(sessionUser?.permissions.includes(permission)),
    [apiMode, sessionUser],
  );

  // Views a cashier session may open. Everything else requires the admin role —
  // enforced here as well as by the backend permission checks.
  const CASHIER_VIEWS = useMemo(
    () => new Set(["pos", "sales", "customers", "customer-returns", "inventory", "batches"]),
    [],
  );
  const isViewAllowed = useCallback(
    (view: string) =>
      !apiMode || !sessionUser || sessionUser.role !== "cashier" || CASHIER_VIEWS.has(view),
    [apiMode, sessionUser, CASHIER_VIEWS],
  );

  const loadErpData = useCallback(
    async (user: SessionUser | null) => {
      if (!apiMode) return;
      const permissions = new Set(user?.permissions ?? []);
      const admin = permissions.has("suppliers.view") || permissions.has("reports.financial");

      const [medicinesResult, categoriesResult, customersResult, salesResult, returnsResult] =
        await Promise.all([
          catalogueApi.medicines(),
          catalogueApi.categories(true),
          customerApi.list(),
          posApi.sales(),
          customerReturnApi.list(),
        ]);

      setMedicines(medicinesResult.map(toMedicine));
      setCategories(categoriesResult.map(toCategory));
      setCustomers(customersResult);
      setSales(salesResult);
      setCustomerReturns(returnsResult);

      if (admin) {
        const [suppliersResult, poResult, supplierReturnsResult, auditResult, alertResult] =
          await Promise.all([
            supplierApi.list(),
            purchaseOrderApi.list(),
            supplierReturnApi.list(),
            permissions.has("audit.view") ? auditApi.list() : Promise.resolve([]),
            permissions.has("alerts.view") ? alertApi.list("all") : Promise.resolve([]),
          ]);
        setSuppliers(suppliersResult);
        setPurchaseOrders(poResult);
        setSupplierReturns(supplierReturnsResult);
        setAuditLogs(auditResult);
        setAlerts(alertResult);
      } else {
        setSuppliers([]);
        setPurchaseOrders([]);
        setSupplierReturns([]);
        setAuditLogs([]);
        setAlerts([]);
      }

      if (permissions.has("settings.view")) {
        const settings = await settingsApi.get();
        setPharmacySettings(mapSettings(settings));
      }
    },
    [apiMode],
  );

  const handleSessionExpired = useCallback(() => {
    setCsrfToken(null);
    setSessionUser(null);
    setAlerts([]);
    setViewMode("public");
    setActiveErpView("dashboard");
    if (typeof window !== "undefined") window.location.hash = "";
    setLoginInitialMode("login");
    setIsLoginModalOpen(true);
  }, []);

  const refresh = useCallback(async () => {
    if (!apiMode) return;
    try {
      await loadErpData(sessionUser);
      setApiError(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleSessionExpired();
        return;
      }
      setApiError(errorMessage(error));
      toast.error(errorMessage(error));
    }
  }, [apiMode, loadErpData, sessionUser, handleSessionExpired]);

  const runApi = useCallback(
    async (action: () => Promise<void>, successMessage?: string) => {
      setApiBusy(true);
      try {
        await action();
        await loadErpData(sessionUser);
        setApiError(null);
        if (successMessage) toast.success(successMessage);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          handleSessionExpired();
          return;
        }
        setApiError(errorMessage(error));
        toast.error(errorMessage(error));
      } finally {
        setApiBusy(false);
      }
    },
    [loadErpData, sessionUser, handleSessionExpired],
  );

  // Parse URL hash or query params on load if provided
  useEffect(() => {
    if (typeof window === "undefined") return;
    // Password reset links arrive as /reset-password?token=... or #reset-password?token=...
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash.replace(/^#/, "");
    const hashParams = new URLSearchParams(hash.includes("?") ? hash.split("?")[1] : "");
    const token = params.get("token") ?? hashParams.get("token");
    const isResetPath =
      window.location.pathname.replace(/\/+$/, "") === "/reset-password" ||
      hash.startsWith("reset-password");
    if (token && (params.has("token") || isResetPath)) {
      setResetToken(token);
      return;
    }
    if (hash === "forgot-password") {
      setLoginInitialMode("forgot");
      setIsLoginModalOpen(true);
      return;
    }
    if (hash.startsWith("app")) {
      const view = hash.replace("app/", "").replace("app", "") || "dashboard";
      setViewMode("erp");
      setActiveErpView(view);
    }
  }, []);

  // Restore the server session and load real data when API mode is enabled.
  useEffect(() => {
    if (!apiMode) return;
    let cancelled = false;
    setApiLoading(true);
    authApi
      .me()
      .then(async (response) => {
        if (cancelled) return;
        setSessionUser(response.user);
        setUserRole(response.user.role);
        if (response.settings) setPharmacySettings(mapSettings(response.settings));
        await loadErpData(response.user);
        if (typeof window !== "undefined" && window.location.hash.startsWith("#app")) {
          setViewMode("erp");
        }
      })
      .catch((error) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          setCsrfToken(null);
          setSessionUser(null);
          if (typeof window !== "undefined" && window.location.hash.startsWith("#app")) {
            setIsLoginModalOpen(true);
          }
        } else {
          setApiError(errorMessage(error));
        }
      })
      .finally(() => {
        if (!cancelled) setApiLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiMode, loadErpData]);

  // Enforce per-view authorization: a cashier session can never render an
  // admin-only view, even via a deep link or stale hash.
  useEffect(() => {
    if (apiMode && sessionUser?.role === "cashier" && !isViewAllowed(activeErpView)) {
      setActiveErpView("pos");
      if (typeof window !== "undefined") window.location.hash = "app/pos";
    }
  }, [apiMode, sessionUser, activeErpView, isViewAllowed]);

  // Handlers
  const handleOpenErp = (targetView = "dashboard") => {
    // In API mode the ERP is never reachable without an authenticated session.
    if (apiMode && !sessionUser) {
      setLoginInitialMode("login");
      setIsLoginModalOpen(true);
      return;
    }
    // Cashiers can only land on counter views — bounce admin targets to POS.
    const effectiveView =
      apiMode && sessionUser?.role === "cashier" && !CASHIER_VIEWS.has(targetView)
        ? "pos"
        : targetView;
    setViewMode("erp");
    setActiveErpView(effectiveView);
    if (typeof window !== "undefined") {
      window.location.hash = `app/${effectiveView}`;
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
          "medicine-scanner",
          "stock-adjustments",
          "ai-invoice",
          "purchase-orders",
          "suppliers",
          "supplier-returns",
          "alerts",
          "expiry",
          "low-stock",
          "reports-sales",
          "reports-inventory",
          "reports-pnl",
          "reports-purchases",
          "expenses",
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
    if (apiMode) {
      const category = categories.find((entry) => entry.name === newMedPartial.category);
      if (!category) {
        toast.error("Select an existing dosage category before creating a medicine.");
        return;
      }
      void runApi(
        async () => {
          await catalogueApi.createMedicine({
            name: newMedPartial.name?.trim() || "Unnamed Medicine",
            genericFormula: newMedPartial.genericFormula?.trim() || "Generic formulation",
            categoryId: category.id,
            manufacturer: newMedPartial.manufacturer || undefined,
            barcode: newMedPartial.barcode || undefined,
            dosage: newMedPartial.dosage || undefined,
            minStockThreshold: newMedPartial.minThreshold ?? 0,
            defaultPurchasePrice: newMedPartial.purchasePrice ?? 0,
            defaultMrp: newMedPartial.mrp ?? 0,
          });
        },
        `${newMedPartial.name || "Medicine"} added to the catalogue.`,
      );
      return;
    }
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
    if (apiMode) {
      const category = categories.find((entry) => entry.name === updatedMed.category);
      if (!category) {
        toast.error("Select an existing dosage category before saving.");
        return;
      }
      void runApi(async () => {
        await catalogueApi.updateMedicine(updatedMed.id, {
          name: updatedMed.name,
          genericFormula: updatedMed.genericFormula,
          categoryId: category.id,
          manufacturer: updatedMed.manufacturer || undefined,
          barcode: updatedMed.barcode || undefined,
          dosage: updatedMed.dosage || undefined,
          minStockThreshold: updatedMed.minThreshold,
          defaultPurchasePrice: updatedMed.purchasePrice,
          defaultMrp: updatedMed.mrp,
        });
      }, `${updatedMed.name} updated.`);
      return;
    }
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
    if (apiMode) {
      void runApi(
        async () => {
          await catalogueApi.deleteMedicine(id);
        },
        `${med?.name ?? "Medicine"} archived.`,
      );
      return;
    }
    setMedicines(medicines.filter((m) => m.id !== id));
    if (med) {
      logAudit("Medicine SKU Deleted", "Medicines", id, `Removed ${med.name} from catalogue`);
    }
  };

  const handleAddCategory = (newCat: CategoryInfo) => {
    if (apiMode) {
      void runApi(async () => {
        await catalogueApi.createCategory({
          name: newCat.name,
          description: newCat.description || undefined,
          color: newCat.color || undefined,
          icon: newCat.iconName || undefined,
        });
      }, `${newCat.name} category created.`);
      return;
    }
    setCategories([...categories, newCat]);
    logAudit("New Dosage Category Created", "Categories", newCat.id, `Created ${newCat.name}`);
  };

  const handleEditCategory = (category: CategoryInfo) => {
    if (apiMode) {
      void runApi(async () => {
        await catalogueApi.updateCategory(category.id, {
          name: category.name,
          description: category.description || undefined,
          color: category.color || undefined,
          icon: category.iconName || undefined,
        });
      }, `${category.name} category updated.`);
      return;
    }
    setCategories(categories.map((item) => (item.id === category.id ? category : item)));
  };

  const handleDeleteCategory = (id: string) => {
    if (apiMode) {
      void runApi(async () => {
        await catalogueApi.deleteCategory(id);
      }, "Category archived.");
      return;
    }
    setCategories(categories.filter((category) => category.id !== id));
  };

  const handleCreatePurchaseOrder = async (payload: {
    supplierId: string;
    expectedDeliveryDate?: string | undefined;
    notes?: string | undefined;
    submit: boolean;
    items: Array<{ medicineId: string; orderedQty: number; unitPrice: number }>;
  }): Promise<PurchaseOrder | null> => {
    if (apiMode) {
      try {
        setApiBusy(true);
        const created = await purchaseOrderApi.create(payload);
        await loadErpData(sessionUser);
        toast.success(`Purchase order ${created.poNumber} created.`);
        return created;
      } catch (error) {
        toast.error(errorMessage(error));
        return null;
      } finally {
        setApiBusy(false);
      }
    }
    return null;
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

  const handleUpdatePurchaseOrder = async (payload: {
    id: string;
    supplierId?: string | undefined;
    expectedDeliveryDate?: string | undefined;
    notes?: string | undefined;
    items?: Array<{ medicineId: string; orderedQty: number; unitPrice: number }> | undefined;
  }): Promise<boolean> => {
    try {
      setApiBusy(true);
      await purchaseOrderApi.update(payload.id, {
        ...(payload.supplierId ? { supplierId: payload.supplierId } : {}),
        ...(payload.expectedDeliveryDate !== undefined
          ? { expectedDeliveryDate: payload.expectedDeliveryDate || null }
          : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        ...(payload.items ? { items: payload.items } : {}),
      });
      await loadErpData(sessionUser);
      toast.success("Draft purchase order updated.");
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    } finally {
      setApiBusy(false);
    }
  };

  const handleAddSupplier = (newSup: Supplier) => {
    if (apiMode) {
      void runApi(async () => {
        await supplierApi.create({
          name: newSup.name,
          contactPerson: newSup.contactPerson || undefined,
          phone: newSup.phone || undefined,
          email: newSup.email || undefined,
          address: newSup.address || undefined,
          city: newSup.city || undefined,
          ntn: (newSup as { ntn?: string }).ntn || undefined,
          notes: (newSup as { notes?: string }).notes || undefined,
        });
      }, `${newSup.name} registered.`);
      return;
    }
    setSuppliers([...suppliers, newSup]);
    logAudit("Distributor Profile Registered", "Suppliers", newSup.id, `Registered ${newSup.name}`);
  };

  const handleCompleteSale = async (newSale: SaleTransaction): Promise<SaleTransaction | null> => {
    if (apiMode) {
      try {
        setApiBusy(true);
        const items = newSale.items
          .map((item) => {
            const medicine = medicines.find(
              (entry) =>
                entry.id === (item as { medicineId?: string }).medicineId ||
                entry.name.toLowerCase() === item.medicineName.toLowerCase(),
            );
            return medicine ? { medicineId: medicine.id, quantity: item.quantity } : null;
          })
          .filter((item): item is { medicineId: string; quantity: number } => item !== null);
        if (items.length === 0) {
          toast.error(
            "The cart could not be matched to the live catalogue. Refresh and try again.",
          );
          return null;
        }
        const discountPercent =
          newSale.subtotal > 0
            ? Math.round((newSale.discount / newSale.subtotal) * 10000) / 100
            : 0;
        const created = await posApi.sell({
          items,
          discountPercent,
          customerId:
            newSale.customerId && newSale.customerId !== "walk-in" ? newSale.customerId : undefined,
          paymentMethod: PAYMENT_METHOD_CODES[newSale.paymentMethod] ?? "CASH",
        });
        await loadErpData(sessionUser);
        toast.success(`Invoice ${created.invoiceNumber} posted.`);
        return created;
      } catch (error) {
        toast.error(errorMessage(error));
        return null;
      } finally {
        setApiBusy(false);
      }
    }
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
    return newSale;
  };

  const handleAddCustomer = (newCust: Customer) => {
    if (apiMode) {
      void runApi(async () => {
        await customerApi.create({
          name: newCust.name,
          phone: newCust.phone || undefined,
          email: newCust.email || undefined,
          isWalkIn: newCust.type === "Walk-in",
        });
      }, `${newCust.name} registered.`);
      return;
    }
    setCustomers([...customers, newCust]);
    logAudit("Patient Registered", "Customers", newCust.id, `Created ${newCust.name}`);
  };

  const handleAddCustomerReturn = async (
    newRet: CustomerReturn,
  ): Promise<CustomerReturn | null> => {
    if (apiMode) {
      try {
        setApiBusy(true);
        const sale = sales.find(
          (entry) =>
            entry.invoiceNumber.toUpperCase() === newRet.originalInvoice.toUpperCase() ||
            entry.id === newRet.originalInvoice,
        );
        if (!sale) {
          toast.error(`Invoice ${newRet.originalInvoice} was not found.`);
          return null;
        }
        const line = newRet.items[0];
        if (!line) {
          toast.error("The return has no line items.");
          return null;
        }
        const saleItem = sale.items.find(
          (item) => item.medicineName.toLowerCase() === line.medicineName.toLowerCase(),
        ) as (SaleTransaction["items"][number] & { id?: string }) | undefined;
        if (!saleItem?.id) {
          toast.error("The selected sale line could not be matched.");
          return null;
        }
        const created = await customerReturnApi.create({
          saleId: sale.id,
          reason: RETURN_REASON_CODES[line.reason] ?? "OTHER",
          items: [{ saleItemId: saleItem.id, quantity: line.returnQty }],
        });
        await loadErpData(sessionUser);
        toast.success(
          `Return ${created.returnNumber} recorded. Stock is quarantined pending pharmacist inspection.`,
        );
        return created;
      } catch (error) {
        toast.error(errorMessage(error));
        return null;
      } finally {
        setApiBusy(false);
      }
    }
    setCustomerReturns([newRet, ...customerReturns]);
    logAudit(
      "Customer Return Processed",
      "Customer Returns",
      newRet.returnNumber,
      `Refunded Rs. ${newRet.totalRefund}`,
    );
    return newRet;
  };

  const handleInspectCustomerReturn = (id: string, decision: "approve" | "reject" | "refund") => {
    if (!apiMode) return;
    void runApi(
      async () => {
        const record = customerReturns.find((entry) => entry.id === id) as
          { reason?: string; items?: Array<{ id: string }> } | undefined;
        if (decision === "approve") {
          const disposition =
            record?.reason === "DAMAGED_PACKAGING" || record?.reason === "QUALITY_ISSUE"
              ? "DAMAGED"
              : "SALEABLE";
          const items = (record?.items ?? []).map((item) => ({
            returnItemId: item.id,
            disposition,
          }));
          await customerReturnApi.approve(id, { items });
        } else if (decision === "reject") {
          await customerReturnApi.reject(id, "Rejected during pharmacist inspection");
        } else {
          await customerReturnApi.refund(id, "CASH");
        }
      },
      decision === "refund"
        ? "Refund recorded."
        : decision === "approve"
          ? "Return approved and stock released."
          : "Return rejected; stock marked as damaged.",
    );
  };

  const handleCreateSupplierReturn = async (payload: {
    supplierId: string;
    batchId: string;
    quantity: number;
    reason: string;
  }): Promise<SupplierReturn | null> => {
    if (!apiMode) return null;
    try {
      setApiBusy(true);
      const created = await supplierReturnApi.create({
        supplierId: payload.supplierId,
        reason: payload.reason,
        items: [{ batchId: payload.batchId, quantity: payload.quantity }],
      });
      const confirmed = await supplierReturnApi.confirm(created.id);
      await loadErpData(sessionUser);
      toast.success(`Debit note ${confirmed.debitNoteNumber || confirmed.id} issued.`);
      return confirmed;
    } catch (error) {
      toast.error(errorMessage(error));
      return null;
    } finally {
      setApiBusy(false);
    }
  };

  const handleAddSupplierReturn = (newRet: SupplierReturn): SupplierReturn => {
    setSupplierReturns([newRet, ...supplierReturns]);
    logAudit(
      "Distributor Debit Note Issued",
      "Supplier Returns",
      newRet.debitNoteNumber,
      `Claim of Rs. ${newRet.totalAmount}`,
    );
    return newRet;
  };

  const handleSupplierReturnTransition = (id: string, action: "confirm" | "credit" | "settle") => {
    if (!apiMode) return;
    void runApi(
      async () => {
        if (action === "confirm") await supplierReturnApi.confirm(id);
        else if (action === "credit") await supplierReturnApi.credit(id, "Credit note received");
        else await supplierReturnApi.settle(id);
      },
      action === "confirm"
        ? "Return confirmed and stock deducted."
        : action === "credit"
          ? "Distributor credit recorded."
          : "Debit note settled.",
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

  const handleUpdateSettings = (newSettings: PharmacySettings) => {
    if (apiMode) {
      void runApi(async () => {
        await settingsApi.update({
          pharmacyName: newSettings.pharmacyName,
          licenseNumber: newSettings.licenseNumber,
          ntnNumber: newSettings.ntnNumber,
          ownerName: newSettings.ownerName,
          phone: newSettings.phone,
          email: newSettings.email || null,
          address: newSettings.address,
          city: newSettings.city,
          currency: newSettings.currency,
          taxRate: newSettings.taxRate,
          invoicePrefix: newSettings.invoicePrefix,
          receiptFooterNote: newSettings.receiptFooterNote,
          enableThermalReceipt: newSettings.enableThermalReceipt,
          enableFefoEnforcement: newSettings.enableFefoEnforcement,
          defaultExpiryAlertDays: newSettings.defaultExpiryAlertDays,
          globalLowStockThreshold: newSettings.globalLowStockThreshold,
        });
      }, "Pharmacy settings saved.");
      return;
    }
    setPharmacySettings(newSettings);
    logAudit("Settings Configuration Updated", "Settings", "SYS-CFG", "Saved regulatory settings");
  };

  const handleAuthenticate = async (email: string, password: string): Promise<Role> => {
    const response = await authApi.login(email, password);
    setSessionUser(response.user);
    setUserRole(response.user.role);
    if (response.settings) setPharmacySettings(mapSettings(response.settings));
    await loadErpData(response.user);
    setApiError(null);
    return response.user.role;
  };

  const handleLogout = async () => {
    if (apiMode) {
      try {
        await authApi.logout();
      } catch {
        // Session may already be gone; clear local state regardless.
      }
      setSessionUser(null);
      setAlerts([]);
    }
    setViewMode("public");
    setActiveErpView("dashboard");
    if (typeof window !== "undefined") window.location.hash = "";
    toast.success("Signed out.");
  };

  // In API mode the ERP shell is never rendered without an authenticated
  // session; visitors always land on the public page / login modal instead.
  const erpLocked = apiMode && !sessionUser;

  // Standalone password-reset screen (linked from /reset-password?token=...)
  if (resetToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-card">
          <div className="mb-6 flex items-center gap-3">
            <BrandLogo size="sm" iconOnly />
            <div>
              <h1 className="text-lg font-bold text-slate-900">MediFlow ERP</h1>
              <p className="text-xs text-slate-500">Reset your password</p>
            </div>
          </div>
          {resetDone ? (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-emerald-800">
                Password updated. All existing sessions were signed out; sign in with your new
                password.
              </div>
              <Button
                className="w-full rounded-xl bg-slate-900 text-xs font-bold text-white"
                onClick={() => {
                  setResetToken(null);
                  setResetDone(false);
                  setLoginInitialMode("login");
                  setIsLoginModalOpen(true);
                }}
              >
                Go to sign in
              </Button>
            </div>
          ) : (
            <ResetPasswordForm
              token={resetToken}
              onSubmit={async (token, newPassword) => {
                await authApi.resetPassword(token, newPassword);
                setResetDone(true);
              }}
              onDone={() => {
                setResetToken(null);
                setResetDone(false);
                setLoginInitialMode("login");
                setIsLoginModalOpen(true);
              }}
            />
          )}
        </div>
        <Toaster position="bottom-right" />
      </div>
    );
  }

  // Render view
  return (
    <>
      {viewMode === "public" || erpLocked ? (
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
          currentUser={sessionUser}
          onLogout={handleLogout}
          apiMode={apiMode}
        >
          {(apiLoading || apiError) && (
            <div className="mb-4 space-y-2">
              {apiLoading && (
                <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-deep-blue">
                  <RefreshCw className="size-3.5 animate-spin" />
                  Loading live pharmacy data…
                </div>
              )}
              {apiError && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
                  <span className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                    {apiError}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={apiBusy}
                    onClick={() => void refresh()}
                    className="h-7 rounded-lg border-rose-200 bg-white text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    Retry
                  </Button>
                </div>
              )}
            </div>
          )}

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
              apiMode={apiMode}
              userName={sessionUser?.name}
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
              onEditCategory={handleEditCategory}
              onDeleteCategory={handleDeleteCategory}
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
              onStockAdded={async (data) => {
                if (apiMode) {
                  const category = categories.find(
                    (entry) => entry.name === data.newMedicine?.category,
                  );
                  if (data.newMedicine && !category) {
                    toast.error("Select an existing dosage category for the new medicine.");
                    return false;
                  }
                  try {
                    setApiBusy(true);
                    await inventoryApi.manualEntry({
                      ...(data.medicineId
                        ? { medicineId: data.medicineId }
                        : {
                            newMedicine: {
                              name: data.newMedicine?.name,
                              genericFormula: data.newMedicine?.genericFormula,
                              categoryId: category?.id,
                              manufacturer: data.newMedicine?.manufacturer,
                            },
                          }),
                      supplierId: data.supplierId,
                      batchNumber: data.batchNumber,
                      mfgDate: data.mfgDate || undefined,
                      expiryDate: data.expiryDate,
                      quantity: data.quantity,
                      purchasePrice: data.purchasePrice,
                      mrp: data.mrp,
                      invoiceRef: data.invoiceRef,
                      reason: data.notes,
                    });
                    await loadErpData(sessionUser);
                    return true;
                  } catch (error) {
                    toast.error(errorMessage(error));
                    return false;
                  } finally {
                    setApiBusy(false);
                  }
                }
                logAudit(
                  "Manual Goods Inward",
                  "Inventory",
                  data.batchNumber,
                  `Inward ${data.quantity} units`,
                );
                return true;
              }}
            />
          )}

          {activeErpView === "medicine-scanner" && (
            <MedicineScannerView
              apiMode={apiMode}
              categories={categories}
              suppliers={suppliers}
              onStockAdded={() => void loadErpData(sessionUser)}
            />
          )}

          {activeErpView === "stock-adjustments" && (
            <StockAdjustmentsView
              medicines={medicines}
              apiMode={apiMode}
              busy={apiBusy}
              onSubmit={async (payload) => {
                try {
                  setApiBusy(true);
                  const result = await inventoryApi.adjust(payload);
                  await loadErpData(sessionUser);
                  toast.success(`Stock adjusted: ${result.previousQty} → ${result.newQty} units.`);
                  return true;
                } catch (error) {
                  toast.error(errorMessage(error));
                  return false;
                } finally {
                  setApiBusy(false);
                }
              }}
            />
          )}

          {activeErpView === "expenses" && <ExpensesView apiMode={apiMode} />}

          {activeErpView === "ai-invoice" && (
            <AiInvoiceUploadView
              medicines={medicines}
              suppliers={suppliers}
              apiMode={apiMode}
              busy={apiBusy}
              onPosted={async () => {
                await loadErpData(sessionUser);
              }}
            />
          )}

          {activeErpView === "purchase-orders" && (
            <PurchaseOrdersView
              purchaseOrders={purchaseOrders}
              suppliers={suppliers}
              medicines={medicines}
              onAddPo={handleAddPo}
              onCreatePo={apiMode ? handleCreatePurchaseOrder : undefined}
              onReceivePo={async (id, payload) => {
                try {
                  await purchaseOrderApi.receive(id, payload);
                  await loadErpData(sessionUser);
                  toast.success("Goods receipt posted and stock updated.");
                  return true;
                } catch (error) {
                  toast.error(errorMessage(error));
                  return false;
                }
              }}
              onCompletePo={async (id) => {
                try {
                  await purchaseOrderApi.complete(id);
                  await loadErpData(sessionUser);
                  toast.success("Purchase order completed.");
                  return true;
                } catch (error) {
                  toast.error(errorMessage(error));
                  return false;
                }
              }}
              onUpdatePo={apiMode ? handleUpdatePurchaseOrder : undefined}
              onCancelPo={
                apiMode
                  ? async (id) => {
                      try {
                        await purchaseOrderApi.cancel(id);
                        await loadErpData(sessionUser);
                        toast.success("Purchase order cancelled.");
                        return true;
                      } catch (error) {
                        toast.error(errorMessage(error));
                        return false;
                      }
                    }
                  : undefined
              }
              userRole={userRole}
            />
          )}

          {activeErpView === "suppliers" && (
            <SupplierManagementView
              suppliers={suppliers}
              onAddSupplier={handleAddSupplier}
              apiMode={apiMode}
              canManage={can("suppliers.manage")}
              onUpdateSupplier={async (id, payload) => {
                try {
                  await supplierApi.update(id, payload);
                  await loadErpData(sessionUser);
                  toast.success("Supplier updated.");
                  return true;
                } catch (error) {
                  toast.error(errorMessage(error));
                  return false;
                }
              }}
              onDeactivateSupplier={async (id) => {
                try {
                  await supplierApi.remove(id);
                  await loadErpData(sessionUser);
                  toast.success("Supplier deactivated.");
                  return true;
                } catch (error) {
                  toast.error(errorMessage(error));
                  return false;
                }
              }}
            />
          )}

          {activeErpView === "pos" && (
            <PointOfSaleView
              medicines={medicines}
              customers={customers}
              onCompleteSale={handleCompleteSale}
              cashierName={
                sessionUser?.name ?? (userRole === "admin" ? "Dr. Pharmacist" : "S. Khan")
              }
              busy={apiBusy}
              taxRate={pharmacySettings.taxRate}
            />
          )}

          {activeErpView === "sales" && (
            <SalesHistoryView
              sales={sales}
              apiMode={apiMode}
              canReverse={can("sales.reverse")}
              busy={apiBusy}
              onReverseSale={async (id, reason) => {
                try {
                  await posApi.reverse(id, reason);
                  await loadErpData(sessionUser);
                  toast.success("Sale reversed and stock restored.");
                  return true;
                } catch (error) {
                  toast.error(errorMessage(error));
                  return false;
                }
              }}
            />
          )}

          {activeErpView === "customers" && (
            <CustomerManagementView
              customers={customers}
              onAddCustomer={handleAddCustomer}
              apiMode={apiMode}
              canManage={can("customers.manage")}
              onEditCustomer={async (id, payload) => {
                try {
                  await customerApi.update(id, payload);
                  await loadErpData(sessionUser);
                  toast.success("Customer profile updated.");
                  return true;
                } catch (error) {
                  toast.error(errorMessage(error));
                  return false;
                }
              }}
            />
          )}

          {activeErpView === "customer-returns" && (
            <CustomerReturnsView
              sales={sales}
              customerReturns={customerReturns}
              onAddReturn={handleAddCustomerReturn}
              onInspectReturn={apiMode ? handleInspectCustomerReturn : undefined}
              apiMode={apiMode}
              busy={apiBusy}
              cashierName={
                sessionUser?.name ?? (userRole === "admin" ? "Dr. Pharmacist" : "S. Khan")
              }
            />
          )}

          {activeErpView === "supplier-returns" && (
            <SupplierReturnsView
              supplierReturns={supplierReturns}
              suppliers={suppliers}
              medicines={medicines}
              onAddSupplierReturn={handleAddSupplierReturn}
              onCreateReturn={apiMode ? handleCreateSupplierReturn : undefined}
              onTransitionReturn={apiMode ? handleSupplierReturnTransition : undefined}
              busy={apiBusy}
              userRole={userRole}
            />
          )}

          {activeErpView === "alerts" && (
            <AlertsCenterView
              medicines={medicines}
              alerts={alerts}
              onAcknowledge={
                apiMode
                  ? (id) =>
                      void runApi(async () => {
                        await alertApi.acknowledge(id);
                      }, "Alert acknowledged.")
                  : undefined
              }
              onResolve={
                apiMode
                  ? (id) =>
                      void runApi(async () => {
                        await alertApi.resolve(id);
                      }, "Alert resolved.")
                  : undefined
              }
              onEvaluate={
                apiMode
                  ? () =>
                      void runApi(async () => {
                        await alertApi.evaluate();
                      }, "Alert evaluation complete.")
                  : undefined
              }
              onOpenPoCreate={() => setActiveErpView("purchase-orders")}
              busy={apiBusy}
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
            <UserManagementView
              currentRole={userRole}
              onRoleSwitch={handleRoleChange}
              apiMode={apiMode}
              currentUserId={sessionUser?.id}
            />
          )}

          {activeErpView === "settings" && (
            <SettingsView settings={pharmacySettings} onUpdateSettings={handleUpdateSettings} />
          )}

          {activeErpView === "audit-logs" && <AuditLogsView logs={auditLogs} />}
        </ErpShell>
      )}

      {/* Enterprise Dual Staff Login Modal (Admin & Cashier) */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => {
          setIsLoginModalOpen(false);
          setLoginInitialMode("login");
        }}
        apiMode={apiMode}
        initialMode={loginInitialMode}
        onAuthenticate={apiMode ? handleAuthenticate : undefined}
        onForgotPassword={
          apiMode
            ? async (email) => {
                const result = await authApi.forgotPassword(email);
                return { message: result.message, devToken: result.devToken };
              }
            : undefined
        }
        onResetPassword={
          apiMode
            ? async (token, newPassword) => {
                await authApi.resetPassword(token, newPassword);
              }
            : undefined
        }
        onLogin={(role, initialView) => {
          setUserRole(role);
          if (apiMode) {
            // The session was just verified by onAuthenticate — enter the ERP
            // directly instead of re-checking sessionUser state (which may not
            // have flushed yet and would bounce the user back to the modal).
            setViewMode("erp");
            setActiveErpView(initialView);
            if (typeof window !== "undefined") {
              window.location.hash = `app/${initialView}`;
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          } else {
            handleOpenErp(initialView);
          }
          if (apiMode) {
            toast.success(
              role === "admin"
                ? "Signed in to the administrator portal."
                : "POS terminal unlocked.",
            );
          } else if (role === "admin") {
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
