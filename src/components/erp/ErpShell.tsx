import { useState, useMemo } from "react";
import { BrandLogo } from "@/components/common/BrandLogo";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  Clock3,
  CreditCard,
  FileText,
  HeartPulse,
  Home,
  LayoutDashboard,
  Menu,
  Package,
  PackagePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Pill,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingCart,
  Tag,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  WalletCards,
  X,
  Boxes,
  Barcode,
  History,
  PackageX,
  LogOut,
  Globe,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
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

interface ErpShellProps {
  currentRole: Role;
  onRoleChange: (role: Role) => void;
  activeView: string;
  onViewChange: (view: string) => void;
  onGoToPublic: () => void;
  medicines: Medicine[];
  children: React.ReactNode;
  currentUser?: { name: string; email: string; role: Role } | null;
  onLogout?: () => void;
  apiMode?: boolean;
}

export function ErpShell({
  currentRole,
  onRoleChange,
  activeView,
  onViewChange,
  onGoToPublic,
  medicines,
  children,
  currentUser,
  onLogout,
  apiMode = false,
}: ErpShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchText, setSearchText] = useState("");

  // Navigation Items according to Role (Admin vs Cashier)
  const navigationGroups = useMemo(() => {
    if (currentRole === "cashier") {
      return [
        {
          label: "Sales Counter",
          items: [
            { id: "pos", label: "Point of Sale (POS)", icon: ShoppingCart },
            { id: "sales", label: "Sales History", icon: CreditCard },
            { id: "customers", label: "Customer Lookup", icon: Users },
            { id: "customer-returns", label: "Customer Returns", icon: RotateCcw },
          ],
        },
        {
          label: "Stock Verification",
          items: [
            { id: "inventory", label: "Medicine Stock Lookup", icon: Pill },
            { id: "batches", label: "Batch & Expiry Lookup", icon: Clock3 },
          ],
        },
      ];
    }

    // Full Admin Navigation
    return [
      {
        label: "Overview",
        items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }],
      },
      {
        label: "Inventory",
        items: [
          { id: "inventory", label: "Medicines Catalogue", icon: Pill },
          { id: "categories", label: "Dosage Categories", icon: Tag },
          { id: "batches", label: "Batch Management", icon: Package },
          { id: "stock-entry", label: "Manual Stock Entry", icon: PackagePlus },
          { id: "medicine-scanner", label: "Medicine Scanner", icon: Barcode },
          { id: "stock-adjustments", label: "Stock Adjustments", icon: PackageX },
          { id: "ai-invoice", label: "AI Invoice Scanning", icon: ScanLine },
        ],
      },
      {
        label: "Procurement",
        items: [
          { id: "purchase-orders", label: "Purchase Orders", icon: ClipboardList },
          { id: "suppliers", label: "Supplier Directory", icon: Truck },
          { id: "supplier-returns", label: "Supplier Debit Notes", icon: RotateCcw },
        ],
      },
      {
        label: "Sales & Counter",
        items: [
          { id: "pos", label: "Point of Sale (POS)", icon: ShoppingCart },
          { id: "sales", label: "Sales History", icon: CreditCard },
          { id: "customers", label: "Patient Registry", icon: Users },
          { id: "customer-returns", label: "Customer Returns", icon: RotateCcw },
        ],
      },
      {
        label: "Monitoring & Alerts",
        items: [
          { id: "alerts", label: "Alerts Center", icon: AlertTriangle },
          { id: "expiry", label: "Expiry Management", icon: Clock3 },
          { id: "low-stock", label: "Low Stock Forecast", icon: Boxes },
        ],
      },
      {
        label: "Analytics & P&L",
        items: [
          { id: "reports-sales", label: "Financial Reports", icon: TrendingUp },
          { id: "expenses", label: "Operating Expenses", icon: WalletCards },
        ],
      },
      {
        label: "Administration",
        items: [
          { id: "users", label: "Users & Roles", icon: Users },
          { id: "settings", label: "Pharmacy Settings", icon: Settings },
          { id: "audit-logs", label: "Activity Audit Logs", icon: History },
        ],
      },
    ];
  }, [currentRole]);

  return (
    <div className="min-h-screen bg-background text-foreground antialiased">
      {/* Mobile Backdrop */}
      {mobileNavOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 h-full w-full bg-slate-900/30 backdrop-blur-xs md:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[256px] flex-col border-r border-border bg-card shadow-xs transition-[width,transform] duration-200",
          collapsed && "md:w-[78px]",
          mobileNavOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
      >
        {/* Brand Header */}
        <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-border/80 px-4">
          <button
            onClick={onGoToPublic}
            className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-95 transition"
            title="Return to Public Website"
          >
            <BrandLogo size="sm" iconOnly={true} />
            <div className={cn("min-w-0 transition-opacity", collapsed && "md:hidden")}>
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[15px] font-bold tracking-tight text-slate-900">
                  MediFlow
                </span>
                <span className="rounded-full bg-brand-blue/10 px-1.5 py-0.5 text-[9px] font-bold text-brand-blue uppercase">
                  {currentRole === "cashier" ? "POS" : "ERP"}
                </span>
              </div>
              <p className="text-[10px] font-medium text-slate-500">
                {currentRole === "cashier" ? "Cashier Terminal" : "Pharmacy System"}
              </p>
            </div>
          </button>
        </div>

        {/* Navigation List */}
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          {navigationGroups.map((group) => (
            <div className="mb-5" key={group.label}>
              <div
                className={cn(
                  "mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400",
                  collapsed && "md:hidden",
                )}
              >
                {group.label}
              </div>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const ItemIcon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <Button
                      key={item.id}
                      type="button"
                      variant="ghost"
                      title={collapsed ? item.label : undefined}
                      onClick={() => {
                        onViewChange(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={cn(
                        "group h-9 w-full justify-start gap-3 rounded-xl px-3 text-xs font-semibold text-slate-600 transition-all hover:bg-sky-soft hover:text-deep-blue",
                        collapsed && "md:justify-center md:px-0",
                        active &&
                          "border-l-[3px] border-brand-blue bg-sky-soft font-bold text-deep-blue shadow-2xs",
                      )}
                    >
                      <ItemIcon
                        className={cn(
                          "size-4 shrink-0",
                          active ? "text-brand-blue" : "text-slate-400 group-hover:text-deep-blue",
                        )}
                      />
                      <span className={cn("truncate", collapsed && "md:hidden")}>{item.label}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer Role & Switcher */}
        <div
          className={cn(
            "shrink-0 border-t border-border/80 p-3.5 space-y-2",
            collapsed && "md:hidden",
          )}
        >
          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`size-2 rounded-full ${currentRole === "admin" ? "bg-brand-blue" : "bg-emerald-500"}`}
              />
              <span className="font-bold text-slate-800 capitalize">{currentRole} Role</span>
            </div>
            {!apiMode && (
              <button
                onClick={() => onRoleChange(currentRole === "admin" ? "cashier" : "admin")}
                className="text-[10px] font-bold text-brand-blue hover:underline"
              >
                Switch
              </button>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onGoToPublic}
            className="w-full h-8 text-[11px] font-bold text-slate-700 rounded-xl"
          >
            <Globe className="size-3.5 mr-1 text-slate-400" />
            <span>Public Website</span>
          </Button>
        </div>
      </aside>

      {/* Main Body */}
      <div
        className={cn(
          "min-h-screen transition-[padding] duration-200",
          collapsed ? "md:pl-[78px]" : "md:pl-[256px]",
        )}
      >
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-border/80 bg-card/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 md:hidden"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden shrink-0 text-slate-400 hover:text-slate-900 md:inline-flex"
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-[18px]" />
            ) : (
              <PanelLeftClose className="size-[18px]" />
            )}
          </Button>

          {/* Breadcrumb Path */}
          <div className="hidden min-w-0 items-center gap-2 text-xs sm:flex">
            <button
              onClick={onGoToPublic}
              className="text-slate-500 hover:text-brand-blue font-medium"
            >
              MediFlow
            </button>
            <span className="text-slate-300">/</span>
            <span className="font-semibold text-slate-800 capitalize">
              {activeView.replace("-", " ")}
            </span>
          </div>

          {/* Quick Search */}
          <div className="relative ml-auto w-full max-w-[340px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search medicines, orders, vouchers..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="h-9.5 rounded-xl border-slate-200 bg-slate-50/80 pl-9 text-xs"
            />
          </div>

          {/* Role Status */}
          <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
            <span
              className={`size-2 rounded-full ${currentRole === "admin" ? "bg-brand-blue" : "bg-emerald-500"}`}
            />
            <span className="font-semibold text-slate-700 capitalize">{currentRole} Portal</span>
          </div>

          {/* Notification Bell */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onViewChange("alerts")}
            className="relative size-9 rounded-xl text-slate-500 hover:text-slate-900"
          >
            <Bell className="size-4" />
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-rose-600 border border-white" />
          </Button>

          {/* User Profile */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-10 gap-2 rounded-xl px-2 hover:bg-slate-100">
                <div className="flex size-8 items-center justify-center rounded-xl bg-gradient-to-tr from-brand-blue to-cyan-bright text-xs font-bold text-white shadow-2xs">
                  {currentUser
                    ? currentUser.name
                        .split(" ")
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase())
                        .join("")
                    : currentRole === "admin"
                      ? "DP"
                      : "SK"}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-bold leading-none text-slate-900">
                    {currentUser?.name ?? (currentRole === "admin" ? "Dr. Pharmacist" : "S. Khan")}
                  </p>
                  <p className="text-[10px] text-slate-400 capitalize mt-0.5">{currentRole}</p>
                </div>
                <ChevronDown className="size-3.5 text-slate-400 hidden sm:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-2xl shadow-card">
              <DropdownMenuLabel className="text-xs font-bold">
                {currentUser?.email ??
                  (currentRole === "admin"
                    ? "Dr. Sarah Khan (Administrator)"
                    : "Bilal Ahmed (Cashier · Terminal 1)")}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {!apiMode && (
                <DropdownMenuItem
                  onClick={() => {
                    const nextRole = currentRole === "admin" ? "cashier" : "admin";
                    onRoleChange(nextRole);
                    toast.success(
                      `Switched account to ${nextRole === "admin" ? "Dr. Sarah Khan (Admin)" : "Bilal Ahmed (Cashier)"}.`,
                    );
                  }}
                  className="text-xs font-semibold text-brand-blue"
                >
                  Switch to {currentRole === "admin" ? "Cashier POS Mode" : "Admin Portal"}
                </DropdownMenuItem>
              )}
              {currentRole === "admin" && (
                <>
                  <DropdownMenuItem onClick={() => onViewChange("settings")} className="text-xs">
                    Pharmacy Settings
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onViewChange("audit-logs")} className="text-xs">
                    Audit Trail & Compliance
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onGoToPublic} className="text-xs font-bold text-slate-700">
                <Globe className="size-3.5 mr-2" />
                <span>Return to Public Website</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={onLogout ?? onGoToPublic}
                className="text-xs font-bold text-rose-600"
              >
                <LogOut className="size-3.5 mr-2" />
                <span>Log Out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* View Body */}
        <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
