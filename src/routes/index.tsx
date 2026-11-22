import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Boxes,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  Clock,
  Clock3,
  CreditCard,
  FileText,
  HeartPulse,
  Home,
  LayoutDashboard,
  Menu,
  Package,
  PackageCheck,
  PackagePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Pill,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingUp,
  Truck,
  Users,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MediFlow ERP | Pharmacy Dashboard" },
      {
        name: "description",
        content: "A clear daily view of pharmacy sales, medicines, stock health, and purchase orders.",
      },
      { property: "og:title", content: "MediFlow ERP | Pharmacy Dashboard" },
      {
        property: "og:description",
        content: "A clear daily view of pharmacy sales, medicines, stock health, and purchase orders.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type ChartRange = "Daily" | "Weekly" | "Monthly" | "Yearly";
type Sale = {
  invoice: string;
  customer: string;
  initials: string;
  cashier: string;
  time: string;
  total: string;
  status: "Paid" | "Pending";
  itemsCount?: number;
};

const navigationGroups: { label: string; items: { label: string; icon: LucideIcon }[] }[] = [
  { label: "Overview", items: [{ label: "Dashboard", icon: LayoutDashboard }] },
  {
    label: "Inventory",
    items: [
      { label: "Medicines", icon: Pill },
      { label: "Categories", icon: Tag },
      { label: "Batch Management", icon: Package },
    ],
  },
  {
    label: "Procurement",
    items: [
      { label: "Purchase Orders", icon: ClipboardList },
      { label: "Suppliers", icon: Truck },
    ],
  },
  {
    label: "Sales",
    items: [
      { label: "Point of Sale", icon: ShoppingCart },
      { label: "Sales History", icon: CreditCard },
      { label: "Customers", icon: Users },
    ],
  },
  {
    label: "Monitoring",
    items: [
      { label: "Alerts Center", icon: AlertTriangle },
      { label: "Expiry Management", icon: Clock3 },
    ],
  },
  { label: "Analytics", items: [{ label: "Reports", icon: Activity }] },
  {
    label: "Administration",
    items: [
      { label: "User Management", icon: Users },
      { label: "Settings", icon: Settings },
    ],
  },
];

const metrics: {
  label: string;
  value: string;
  detail: string;
  change?: string;
  direction?: "up" | "down";
  icon: LucideIcon;
  tone: "blue" | "cyan" | "green" | "mint" | "orange";
  sparkline: number[];
}[] = [
  {
    label: "Today's Sales",
    value: "Rs. 85,400",
    detail: "compared to yesterday",
    change: "+12.5%",
    direction: "up",
    icon: WalletCards,
    tone: "blue",
    sparkline: [48, 54, 52, 68, 64, 76, 85],
  },
  {
    label: "Monthly Revenue",
    value: "Rs. 12,45,800",
    detail: "compared to last month",
    change: "+8.2%",
    direction: "up",
    icon: CreditCard,
    tone: "cyan",
    sparkline: [92, 98, 102, 110, 115, 120, 124.5],
  },
  {
    label: "Estimated Gross Profit",
    value: "Rs. 2,18,400",
    detail: "this month",
    change: "+5.4%",
    direction: "up",
    icon: Activity,
    tone: "green",
    sparkline: [18, 19, 18.5, 20, 20.8, 21.2, 21.8],
  },
  {
    label: "Total Medicines",
    value: "1,248",
    detail: "42 nearing expiry",
    icon: Pill,
    tone: "mint",
    sparkline: [1220, 1228, 1234, 1239, 1242, 1245, 1248],
  },
  {
    label: "Inventory Valuation",
    value: "Rs. 18,75,000",
    detail: "across all medicines",
    icon: Package,
    tone: "blue",
    sparkline: [175, 178, 180, 182, 184, 186, 187.5],
  },
  {
    label: "Pending Purchase Orders",
    value: "07",
    detail: "3 expected this week",
    icon: ClipboardList,
    tone: "orange",
    sparkline: [11, 10, 12, 9, 8, 8, 7],
  },
];

const chartData: Record<ChartRange, { label: string; revenue: number }[]> = {
  Daily: [
    { label: "Mon", revenue: 53200 },
    { label: "Tue", revenue: 68100 },
    { label: "Wed", revenue: 59700 },
    { label: "Thu", revenue: 76400 },
    { label: "Fri", revenue: 70900 },
    { label: "Sat", revenue: 92700 },
    { label: "Sun", revenue: 85400 },
  ],
  Weekly: [
    { label: "Week 1", revenue: 318000 },
    { label: "Week 2", revenue: 362000 },
    { label: "Week 3", revenue: 341000 },
    { label: "Week 4", revenue: 426000 },
  ],
  Monthly: [
    { label: "Jun", revenue: 920000 },
    { label: "Jul", revenue: 1040000 },
    { label: "Aug", revenue: 980000 },
    { label: "Sep", revenue: 1110000 },
    { label: "Oct", revenue: 1150000 },
    { label: "Nov", revenue: 1245800 },
  ],
  Yearly: [
    { label: "2019", revenue: 7800000 },
    { label: "2020", revenue: 8450000 },
    { label: "2021", revenue: 10200000 },
    { label: "2022", revenue: 11900000 },
    { label: "2023", revenue: 13200000 },
    { label: "2024", revenue: 14800000 },
    { label: "2025", revenue: 15900000 },
    { label: "2026", revenue: 16700000 },
  ],
};

const categorySales = [
  { name: "Tablets", amount: 38, color: "var(--brand-blue)" },
  { name: "Capsules", amount: 24, color: "var(--cyan-bright)" },
  { name: "Syrups", amount: 18, color: "var(--success)" },
  { name: "Injections", amount: 12, color: "var(--warning)" },
  { name: "Other", amount: 8, color: "oklch(0.62 0.16 285)" },
];

const lowStock = [
  { name: "Amoxicillin 500 mg", category: "Capsules", quantity: 12, minimum: 40 },
  { name: "Cetirizine 10 mg", category: "Tablets", quantity: 18, minimum: 50 },
  { name: "Azithromycin 250 mg", category: "Tablets", quantity: 9, minimum: 30 },
];

const expiringItems = [
  { name: "Omeprazole 20 mg", batch: "MF24081", quantity: 48, expiry: "30 Nov 2026", days: 8 },
  { name: "Paracetamol syrup", batch: "MF24103", quantity: 22, expiry: "08 Dec 2026", days: 16 },
  { name: "Insulin glargine", batch: "MF23087", quantity: 6, expiry: "18 Dec 2026", days: 26 },
];

const expiredItems = [
  { name: "Doxycycline 100 mg", batch: "MF22904", quantity: 14, expiry: "10 Nov 2026" },
  { name: "Metformin 500 mg", batch: "MF22817", quantity: 23, expiry: "02 Nov 2026" },
];

const topSellingMedicines = [
  {
    rank: 1,
    name: "Panadol Extra",
    dosage: "500 mg",
    manufacturer: "GSK",
    category: "Tablets",
    unitsSold: 482,
    revenue: "Rs. 14,460",
    stockStatus: "In Stock" as const,
    stockPercentage: 86,
  },
  {
    rank: 2,
    name: "Augmentin",
    dosage: "625 mg",
    manufacturer: "GSK",
    category: "Tablets",
    unitsSold: 315,
    revenue: "Rs. 69,300",
    stockStatus: "In Stock" as const,
    stockPercentage: 64,
  },
  {
    rank: 3,
    name: "Brufen",
    dosage: "400 mg",
    manufacturer: "Abbott",
    category: "Tablets",
    unitsSold: 274,
    revenue: "Rs. 13,700",
    stockStatus: "Low Stock" as const,
    stockPercentage: 24,
  },
  {
    rank: 4,
    name: "Risek",
    dosage: "40 mg",
    manufacturer: "Getz Pharma",
    category: "Capsules",
    unitsSold: 210,
    revenue: "Rs. 37,800",
    stockStatus: "In Stock" as const,
    stockPercentage: 78,
  },
  {
    rank: 5,
    name: "Arinac Forte",
    dosage: "400/60 mg",
    manufacturer: "Abbott",
    category: "Tablets",
    unitsSold: 188,
    revenue: "Rs. 16,920",
    stockStatus: "In Stock" as const,
    stockPercentage: 58,
  },
];

const purchaseOrders = [
  {
    number: "PO-2026-0184",
    supplier: "WellSpring Distributors",
    date: "20 Nov",
    delivery: "24 Nov",
    items: 18,
    status: "Ordered",
  },
  {
    number: "PO-2026-0181",
    supplier: "Crescent Pharma",
    date: "18 Nov",
    delivery: "22 Nov",
    items: 12,
    status: "Partially Received",
  },
  {
    number: "PO-2026-0179",
    supplier: "MedSupply Co.",
    date: "16 Nov",
    delivery: "21 Nov",
    items: 8,
    status: "Completed",
  },
  {
    number: "PO-2026-0176",
    supplier: "NovaCare Logistics",
    date: "14 Nov",
    delivery: "19 Nov",
    items: 24,
    status: "Completed",
  },
];

const recentSales: Sale[] = [
  {
    invoice: "INV-10482",
    customer: "Ayesha Malik",
    initials: "AM",
    cashier: "S. Khan",
    time: "Today, 10:42 AM",
    total: "Rs. 4,850",
    status: "Paid",
    itemsCount: 4,
  },
  {
    invoice: "INV-10481",
    customer: "Bilal Ahmed",
    initials: "BA",
    cashier: "M. Raza",
    time: "Today, 10:28 AM",
    total: "Rs. 2,140",
    status: "Paid",
    itemsCount: 2,
  },
  {
    invoice: "INV-10480",
    customer: "Sara Hussain",
    initials: "SH",
    cashier: "S. Khan",
    time: "Today, 10:15 AM",
    total: "Rs. 7,620",
    status: "Pending",
    itemsCount: 6,
  },
  {
    invoice: "INV-10479",
    customer: "Usman Ali",
    initials: "UA",
    cashier: "F. Iqbal",
    time: "Today, 09:54 AM",
    total: "Rs. 1,375",
    status: "Paid",
    itemsCount: 1,
  },
  {
    invoice: "INV-10478",
    customer: "Fatima Noor",
    initials: "FN",
    cashier: "S. Khan",
    time: "Today, 09:20 AM",
    total: "Rs. 3,290",
    status: "Paid",
    itemsCount: 3,
  },
];

const recentStockMovements = [
  {
    id: "SM-9024",
    medicine: "Panadol Extra 500 mg",
    batch: "MF24190",
    type: "Stock In" as const,
    quantity: "+200 units",
    destination: "WellSpring Inward PO-0181",
    timestamp: "Today, 10:30 AM",
    user: "Dr. Pharmacist",
  },
  {
    id: "SM-9023",
    medicine: "Amoxicillin 500 mg",
    batch: "MF24089",
    type: "Dispensed" as const,
    quantity: "-3 packs",
    destination: "Patient Sale INV-10482",
    timestamp: "Today, 10:42 AM",
    user: "S. Khan",
  },
  {
    id: "SM-9022",
    medicine: "Cetirizine 10 mg",
    batch: "MF24112",
    type: "Dispensed" as const,
    quantity: "-2 packs",
    destination: "Patient Sale INV-10480",
    timestamp: "Today, 10:15 AM",
    user: "S. Khan",
  },
  {
    id: "SM-9021",
    medicine: "Metformin 500 mg",
    batch: "MF22817",
    type: "Quarantined" as const,
    quantity: "-23 units",
    destination: "Quarantine Log #418",
    timestamp: "Today, 09:15 AM",
    user: "Dr. Pharmacist",
  },
  {
    id: "SM-9020",
    medicine: "Augmentin 625 mg",
    batch: "MF24177",
    type: "Stock In" as const,
    quantity: "+50 units",
    destination: "Crescent PO-0179",
    timestamp: "Yesterday, 05:20 PM",
    user: "M. Raza",
  },
];

const quickActions: {
  id: string;
  label: string;
  subtitle: string;
  icon: LucideIcon;
  fields: string[];
  tone: "blue" | "cyan" | "mint" | "indigo" | "sky" | "orange";
}[] = [
  { id: "sale", label: "New Sale", subtitle: "POS Terminal", icon: ShoppingCart, fields: ["Customer name", "Sale amount"], tone: "blue" },
  { id: "medicine", label: "Add Medicine", subtitle: "New SKU Catalog", icon: Pill, fields: ["Medicine name", "Category", "Selling price"], tone: "cyan" },
  { id: "stock", label: "Manual Stock Entry", subtitle: "Batch Inward / Adj.", icon: PackagePlus, fields: ["Medicine name", "Quantity to add", "Batch number"], tone: "mint" },
  { id: "purchase", label: "Create Purchase Order", subtitle: "Supplier Reorder", icon: ClipboardList, fields: ["Supplier", "Number of items", "Expected delivery"], tone: "indigo" },
  { id: "upload", label: "Upload Supplier Invoice", subtitle: "Digitize Inward", icon: FileText, fields: ["Supplier name", "Invoice number"], tone: "sky" },
  { id: "alerts", label: "View Alerts", subtitle: "3 Items Need Review", icon: AlertTriangle, fields: [], tone: "orange" },
];

const searchItems = [
  { label: "Amoxicillin 500 mg", detail: "Medicine · Low stock (12 units)", icon: Pill },
  { label: "Cetirizine 10 mg", detail: "Medicine · Low stock (18 units)", icon: Pill },
  { label: "Panadol Extra 500 mg", detail: "Medicine · Top Seller (#1)", icon: Pill },
  { label: "Augmentin 625 mg", detail: "Medicine · Top Seller (#2)", icon: Pill },
  { label: "Omeprazole 20 mg", detail: "Batch MF24081 · Expires in 8 days", icon: Clock3 },
  { label: "INV-10482", detail: "Sale · Ayesha Malik · Rs. 4,850", icon: FileText },
  { label: "PO-2026-0184", detail: "Purchase order · WellSpring Distributors", icon: ClipboardList },
];

function Index() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [chartRange, setChartRange] = useState<ChartRange>("Daily");
  const [dateRange, setDateRange] = useState("Today");
  const [action, setAction] = useState<(typeof quickActions)[number] | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Sale | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const visibleSearchItems = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) return [];
    return searchItems.filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(query));
  }, [searchText]);

  const currentDate = new Intl.DateTimeFormat("en-PK", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  const closeAction = () => setAction(null);

  const handleActionSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!action) return;
    toast.success(`${action.label} submitted successfully.`);
    closeAction();
  };

  const handleRefresh = () => {
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 600);
    toast.success("Dashboard metrics updated.");
  };

  const openNavigationItem = (label: string) => {
    setMobileNavOpen(false);
    if (label !== "Dashboard") toast.info(`${label} will be available in a future module.`);
  };

  const handleSearchResult = (label: string) => {
    setSearchText("");
    if (label.startsWith("INV-")) {
      const invoice = recentSales.find((sale) => sale.invoice === label);
      if (invoice) setSelectedInvoice(invoice);
      return;
    }
    toast.info(`${label} selected.`);
  };

  return (
    <div className="min-h-screen bg-background text-foreground antialiased">
      {mobileNavOpen && (
        <Button
          variant="ghost"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 h-full w-full rounded-none bg-foreground/25 backdrop-blur-xs hover:bg-foreground/25 md:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Navigation Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[256px] flex-col border-r border-border bg-card shadow-xs transition-[width,transform] duration-200",
          collapsed && "md:w-[78px]",
          mobileNavOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
      >
        <div className="flex h-[72px] shrink-0 items-center gap-3 border-b border-border/80 px-5">
          <div className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-brand-blue to-cyan-bright text-primary-foreground shadow-sm">
            <Plus className="size-5 stroke-[2.75]" aria-hidden="true" />
            <span className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full border-2 border-card bg-emerald-500" />
          </div>
          <div className={cn("min-w-0 transition-opacity", collapsed && "md:hidden")}>
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[15px] font-bold tracking-tight text-foreground">MediFlow</span>
              <span className="rounded-full bg-brand-blue/10 px-1.5 py-0.2 text-[9px] font-bold tracking-wider text-brand-blue uppercase">ERP</span>
            </div>
            <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Pharmacy System</div>
          </div>
        </div>

        <nav aria-label="Main navigation" className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          {navigationGroups.map((group) => (
            <div className="mb-5" key={group.label}>
              <div className={cn("mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80", collapsed && "md:hidden")}>
                {group.label}
              </div>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const ItemIcon = item.icon;
                  const active = item.label === "Dashboard";
                  return (
                    <Button
                      key={item.label}
                      type="button"
                      variant="ghost"
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      onClick={() => openNavigationItem(item.label)}
                      className={cn(
                        "group h-9 w-full justify-start gap-3 rounded-lg px-3 text-[13px] font-medium text-muted-foreground transition-all duration-150 hover:bg-sky-soft hover:text-deep-blue",
                        collapsed && "md:justify-center md:px-0",
                        active && "border-l-[3px] border-brand-blue bg-sky-soft/90 font-semibold text-deep-blue hover:bg-sky-soft shadow-2xs",
                      )}
                    >
                      <ItemIcon className={cn("size-[17px] shrink-0 transition-colors", active ? "text-brand-blue" : "text-muted-foreground group-hover:text-deep-blue")} aria-hidden="true" />
                      <span className={cn("truncate", collapsed && "md:hidden")}>{item.label}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className={cn("shrink-0 border-t border-border/80 p-4", collapsed && "md:hidden")}>
          <div className="flex items-center gap-2.5 rounded-xl border border-success/15 bg-mint-soft/70 px-3 py-2.5">
            <span className="relative flex size-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">Operational Status</p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">All systems synced · Live</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Container */}
      <div className={cn("min-h-screen transition-[padding] duration-200", collapsed ? "md:pl-[78px]" : "md:pl-[256px]")}>
        {/* Header */}
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-border/80 bg-card/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open navigation"
            className="shrink-0 md:hidden"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden shrink-0 text-muted-foreground hover:text-foreground md:inline-flex"
            onClick={() => setCollapsed((current) => !current)}
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
          </Button>

          <div className="hidden min-w-0 items-center gap-2 text-[13px] sm:flex">
            <span className="text-muted-foreground">Overview</span>
            <span className="text-border">/</span>
            <span className="truncate font-semibold text-foreground">Pharmacy Dashboard</span>
          </div>

          {/* Quick Search */}
          <div className="relative ml-auto w-full max-w-[380px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70" aria-hidden="true" />
            <Input
              type="search"
              aria-label="Search medicines, invoices, and orders"
              placeholder="Search medicines, invoices, orders..."
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && visibleSearchItems[0]) handleSearchResult(visibleSearchItems[0].label);
                if (event.key === "Escape") setSearchText("");
              }}
              className="h-9.5 rounded-lg border-border/90 bg-background/80 pl-9 pr-9 text-xs placeholder:text-muted-foreground/70 focus-visible:ring-1 focus-visible:ring-brand-blue"
            />
            {searchText && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Clear search"
                onClick={() => setSearchText("")}
                className="absolute right-1 top-1/2 size-7 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </Button>
            )}
            {searchText.trim() && (
              <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-popover p-2 shadow-card animate-in fade-in-50 zoom-in-95">
                <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">Matching Records</p>
                {visibleSearchItems.length ? (
                  visibleSearchItems.map((result) => {
                    const ResultIcon = result.icon;
                    return (
                      <Button
                        type="button"
                        variant="ghost"
                        key={result.label}
                        onClick={() => handleSearchResult(result.label)}
                        className="h-auto w-full justify-start gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-sky-soft"
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-brand-blue/10 text-brand-blue">
                          <ResultIcon className="size-3.5 shrink-0" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-foreground">{result.label}</span>
                          <span className="block truncate text-[11px] font-normal text-muted-foreground">{result.detail}</span>
                        </span>
                      </Button>
                    );
                  })
                ) : (
                  <p className="px-2.5 py-3 text-xs text-muted-foreground">No matching records found.</p>
                )}
              </div>
            )}
          </div>

          {/* Notifications Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Notifications, 3 unread" className="relative shrink-0 rounded-lg text-muted-foreground hover:text-foreground">
                <Bell className="size-[18px]" />
                <span className="absolute right-1.5 top-1.5 size-2 rounded-full border-2 border-card bg-danger" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[330px] rounded-xl p-2 shadow-card">
              <DropdownMenuLabel className="flex items-center justify-between px-2.5 py-2 text-xs font-bold text-foreground">
                <span>Alerts & Notifications</span>
                <Badge className="border-transparent bg-sky-soft text-[10px] font-semibold text-brand-blue">3 pending</Badge>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <NotificationItem title="Low stock threshold" description="Azithromycin 250 mg · 9 units remaining" tone="warning" />
              <NotificationItem title="Batch nearing expiry" description="Omeprazole batch MF24081 · 8 days left" tone="danger" />
              <NotificationItem title="Purchase order arrived" description="PO-2026-0181 received partially" tone="success" />
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setAction(quickActions[5] ?? null)} className="justify-center text-xs font-semibold text-brand-blue">
                Open Full Alerts Center
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Help Support */}
          <Button variant="ghost" size="icon" aria-label="Help and support" className="hidden shrink-0 rounded-lg text-muted-foreground hover:text-foreground sm:inline-flex" onClick={() => setHelpOpen(true)}>
            <CircleHelp className="size-[18px]" />
          </Button>

          {/* User Profile */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-10 shrink-0 gap-2.5 rounded-xl px-1.5 hover:bg-sky-soft/60 sm:px-2.5">
                <div className="relative flex size-8 items-center justify-center rounded-xl bg-gradient-to-tr from-brand-blue/20 to-cyan-bright/30 text-xs font-bold text-deep-blue shadow-2xs">
                  DP
                  <span className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full border-2 border-card bg-emerald-500" />
                </div>
                <span className="hidden text-left sm:block">
                  <span className="block text-xs font-semibold leading-4 text-foreground">Dr. Pharmacist</span>
                  <span className="block text-[10px] leading-3 text-muted-foreground">Admin / Pharmacist</span>
                </span>
                <ChevronDown className="hidden size-3.5 text-muted-foreground sm:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5 shadow-card">
              <DropdownMenuLabel className="px-2.5 py-1.5 text-xs font-bold">Dr. Pharmacist</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => toast.info("Profile settings will be available in a future module.")} className="text-xs">Profile settings</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toast.info("Pharmacy settings will be available in a future module.")} className="text-xs">Pharmacy settings</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Dashboard Body */}
        <main className="mx-auto max-w-[1600px] space-y-6 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
          {/* 1. Welcome Banner */}
          <section className="dashboard-welcome relative overflow-hidden rounded-2xl border border-brand-blue/20 p-5 shadow-card sm:p-7">
            <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
              <div className="min-w-0">
                <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-brand-blue/20 bg-card/85 px-3 py-1 text-[11px] font-semibold text-deep-blue shadow-2xs backdrop-blur-xs">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-bright opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full bg-brand-blue" />
                  </span>
                  <HeartPulse className="size-3.5 text-brand-blue" aria-hidden="true" />
                  <span>Clinical Pharmacy Operations</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  Good Morning, <span className="bg-gradient-to-r from-deep-blue to-brand-blue bg-clip-text text-transparent">Dr. Pharmacist</span>
                </h1>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  Real-time pharmacy dispensing, stock valuation, and supplier procurement metrics for today.
                </p>
                <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5 text-brand-blue" />{currentDate}</span>
                  <span className="inline-flex items-center gap-1.5"><Home className="size-3.5 text-brand-blue" />Central Pharmacy · Lahore</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-mint-soft px-2.5 py-0.5 text-[11px] text-success">
                    <ShieldCheck className="size-3 text-success" />
                    Compliance Verified
                  </span>
                </div>
              </div>

              {/* Right Side: Medical Illustration & Controls */}
              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <MedicalWelcomeIllustration />
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="h-9.5 gap-2 rounded-xl border-border/80 bg-card/90 px-3.5 text-xs font-semibold shadow-2xs hover:bg-sky-soft/60">
                        <CalendarDays className="size-3.5 text-brand-blue" />
                        <span>{dateRange}</span>
                        <ChevronDown className="size-3.5 text-muted-foreground" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded-xl shadow-card">
                      {["Today", "Last 7 days", "This month", "Custom dates"].map((range) => (
                        <DropdownMenuItem key={range} onSelect={() => setDateRange(range)} className="text-xs">
                          {dateRange === range && <Check className="mr-1.5 size-3.5 text-brand-blue" />}
                          {range}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Refresh dashboard metrics"
                    title="Refresh dashboard metrics"
                    className="size-9.5 rounded-xl border-border/80 bg-card/90 shadow-2xs hover:bg-sky-soft/60"
                    onClick={handleRefresh}
                  >
                    <Activity className={cn("size-4 text-brand-blue transition-transform", refreshing && "animate-spin")} />
                  </Button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Refined KPI Cards (6 metrics preserved with sparklines & micro-indicators) */}
          <section aria-label="Pharmacy performance metrics" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {metrics.map((metric) => (
              <MetricCard key={metric.label} metric={metric} />
            ))}
          </section>

          {/* 3. Refined Quick Actions */}
          <section aria-labelledby="quick-actions-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 id="quick-actions-heading" className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <span>Quick Actions</span>
                  <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[10px] font-semibold text-brand-blue">Frequent Tasks</span>
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Direct access to core pharmacy dispensing, inventory, and supplier workflows</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
              {quickActions.map((item) => (
                <QuickActionButton key={item.id} item={item} onSelect={() => setAction(item)} />
              ))}
            </div>
          </section>

          {/* 4. Lower Sections: Sales Analytics (Area Chart & Donut Chart) */}
          <section aria-label="Sales analytics overview" className="grid min-w-0 gap-5 2xl:grid-cols-[minmax(0,1.75fr)_minmax(320px,0.95fr)]">
            {/* Sales Overview Area Chart */}
            <Surface>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 px-5 pb-3.5 pt-5 sm:px-6">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[15px] font-bold text-foreground">Sales Overview</h2>
                    <span className="rounded-full bg-sky-soft px-2 py-0.5 text-[10px] font-semibold text-brand-blue">Revenue Trend</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">Pharmacy billing volume · {dateRange.toLowerCase()}</p>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-border/70 bg-background/80 p-0.5">
                  {(["Daily", "Weekly", "Monthly", "Yearly"] as ChartRange[]).map((range) => (
                    <Button
                      type="button"
                      key={range}
                      variant="ghost"
                      size="sm"
                      onClick={() => setChartRange(range)}
                      className={cn(
                        "h-7 rounded-md px-2.5 text-[11px] font-medium transition-all",
                        chartRange === range ? "bg-card font-semibold text-brand-blue shadow-xs" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {range}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Chart Stats Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 pt-3.5 sm:px-6">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <span className="size-2.5 rounded-full bg-brand-blue" />
                    <span>Total Period:</span>
                    <span className="font-bold text-deep-blue">
                      Rs. {chartData[chartRange][chartData[chartRange].length - 1]?.revenue.toLocaleString("en-PK")}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-mint-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                    <ArrowUpRight className="size-3" />
                    12.5% vs prev
                  </span>
                </div>
                <div className="hidden text-xs text-muted-foreground sm:block">
                  Avg. per ticket: <strong className="font-semibold text-foreground">Rs. 2,840</strong>
                </div>
              </div>

              {/* Chart Graphic */}
              <div className="h-[270px] w-full px-2 pb-4 pt-2 sm:h-[300px] sm:px-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData[chartRange]} margin={{ top: 12, right: 18, left: 6, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesDualGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--brand-blue)" stopOpacity={0.28} />
                        <stop offset="50%" stopColor="var(--cyan-bright)" stopOpacity={0.12} />
                        <stop offset="100%" stopColor="var(--brand-blue)" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" opacity={0.6} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} dy={9} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={formatCompactCurrency} width={68} />
                    <Tooltip
                      cursor={{ stroke: "var(--brand-blue)", strokeDasharray: "4 4", strokeWidth: 1.5 }}
                      formatter={(value) => [`Rs. ${Number(value).toLocaleString("en-PK")}`, "Revenue"]}
                      contentStyle={{
                        border: "1px solid var(--border)",
                        borderRadius: "12px",
                        background: "var(--popover)",
                        color: "var(--popover-foreground)",
                        boxShadow: "var(--shadow-card)",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="var(--brand-blue)"
                      strokeWidth={2.75}
                      fill="url(#salesDualGradient)"
                      activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)", fill: "var(--cyan-bright)" }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Surface>

            {/* Sales by Category Donut Chart */}
            <Surface>
              <div className="border-b border-border/60 px-5 pb-3.5 pt-5 sm:px-6">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-bold text-foreground">Sales by Category</h2>
                  <span className="rounded-full bg-mint-soft px-2 py-0.5 text-[10px] font-semibold text-success">Active Mix</span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">Product share of today's pharmacy transactions</p>
              </div>
              <div className="grid grid-cols-[minmax(140px,0.9fr)_minmax(120px,1fr)] items-center gap-2 px-3 pb-5 pt-3 sm:px-5">
                <div className="relative h-[220px] min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={categorySales} dataKey="amount" nameKey="name" innerRadius="64%" outerRadius="88%" paddingAngle={4} stroke="none">
                        {categorySales.map((category) => (
                          <Cell key={category.name} fill={category.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => [`${value}%`, "Sales Volume"]}
                        contentStyle={{
                          border: "1px solid var(--border)",
                          borderRadius: "10px",
                          background: "var(--popover)",
                          color: "var(--popover-foreground)",
                          boxShadow: "var(--shadow-card)",
                          fontSize: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[24px] font-bold tracking-tight text-foreground">100%</span>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Category Mix</span>
                  </div>
                </div>
                <div className="space-y-2.5 pr-2">
                  {categorySales.map((category) => (
                    <div key={category.name} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
                        <span className="truncate font-medium text-foreground">{category.name}</span>
                      </span>
                      <span className="font-bold text-foreground">{category.amount}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </Surface>
          </section>

          {/* 5. Inventory & Expiry Health Vigilance (Low Stock, Expiring, Expired) */}
          <section aria-label="Inventory health vigilance" className="grid min-w-0 gap-5 xl:grid-cols-3">
            {/* Low Stock Medicines */}
            <Surface>
              <SectionHeading
                title="Low Stock Medicines"
                subtitle="Items below minimum reorder threshold"
                badge={<Badge variant="outline" className="border-warning/30 bg-warning/10 text-[10px] font-bold text-warning">3 Critical</Badge>}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1 rounded-lg px-2 text-xs font-semibold text-brand-blue hover:bg-sky-soft"
                    onClick={() => setAction(quickActions[3] ?? null)}
                  >
                    <span>Create PO</span>
                    <ArrowRight className="size-3.5" />
                  </Button>
                }
              />
              <div className="divide-y divide-border/70 px-5">
                {lowStock.map((item) => {
                  const stockLevel = Math.round((item.quantity / item.minimum) * 100);
                  return (
                    <div key={item.name} className="py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-foreground">{item.name}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{item.category}</p>
                        </div>
                        <Badge variant="outline" className="shrink-0 border-warning/30 bg-warning/10 px-2 text-[10px] font-semibold text-warning">
                          Low stock
                        </Badge>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-3 text-[11px]">
                        <span className="text-muted-foreground">
                          On hand: <strong className="font-bold text-foreground">{item.quantity}</strong> / {item.minimum} min
                        </span>
                        <span className="font-semibold text-warning">{stockLevel}%</span>
                      </div>
                      <Progress value={stockLevel} className="mt-1.5 h-1.5 bg-warning/15" />
                    </div>
                  );
                })}
              </div>
            </Surface>

            {/* Expiring Medicines */}
            <Surface>
              <SectionHeading
                title="Expiring Medicines"
                subtitle="Batches reaching expiry within 30 days"
                badge={<Badge variant="outline" className="border-warning/30 bg-warning/10 text-[10px] font-bold text-warning">3 Batches</Badge>}
              />
              <div className="divide-y divide-border/70 px-5">
                {expiringItems.map((item) => (
                  <div className="py-3.5" key={item.batch}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-foreground">{item.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">Batch {item.batch} · {item.quantity} units</p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "shrink-0 gap-1 px-2 text-[10px] font-semibold",
                          item.days <= 10 ? "border-danger/25 bg-danger/10 text-danger" : "border-warning/25 bg-warning/10 text-warning",
                        )}
                      >
                        <Clock className="size-3" />
                        {item.days} days
                      </Badge>
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Expiry date: <span className="font-medium text-foreground">{item.expiry}</span>
                    </p>
                  </div>
                ))}
              </div>
            </Surface>

            {/* Expired Stock Alerts */}
            <Surface>
              <SectionHeading
                title="Expired Stock Alerts"
                subtitle="Items to remove immediately from shelves"
                badge={<Badge variant="outline" className="border-danger/30 bg-danger/10 text-[10px] font-bold text-danger">Quarantine</Badge>}
              />
              <div className="divide-y divide-border/70 px-5">
                {expiredItems.map((item) => (
                  <div className="py-3.5" key={item.batch}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-foreground">{item.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">Batch {item.batch} · {item.quantity} units</p>
                      </div>
                      <Badge variant="outline" className="shrink-0 border-danger/30 bg-danger/10 px-2 text-[10px] font-bold text-danger">
                        Expired
                      </Badge>
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Expired on: <span className="font-semibold text-danger">{item.expiry}</span>
                    </p>
                  </div>
                ))}
              </div>
              <div className="mx-5 mb-4 mt-2 flex items-start gap-2.5 rounded-xl border border-danger/20 bg-danger/5 p-3 text-[11px] leading-4 text-muted-foreground">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
                <div className="min-w-0">
                  <span className="font-semibold text-danger">Mandatory Protocol: </span>
                  Isolate expired batches from active dispensing and record disposal in the waste register.
                </div>
              </div>
            </Surface>
          </section>

          {/* 6. Operations & Procurement (Top-Selling Medicines & Purchase Order Overview) */}
          <section aria-label="Operations and procurement" className="grid min-w-0 gap-5 lg:grid-cols-2">
            {/* Top-Selling Medicines */}
            <Surface>
              <SectionHeading
                title="Top-Selling Medicines"
                subtitle="Best-performing formulations by sales volume"
                badge={<Badge variant="outline" className="border-brand-blue/25 bg-sky-soft text-[10px] font-bold text-brand-blue">Top 5</Badge>}
              />
              <div className="divide-y divide-border/70 px-5">
                {topSellingMedicines.map((med) => (
                  <div key={med.name} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sky-soft text-xs font-bold text-brand-blue">
                        #{med.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-foreground">{med.name} <span className="font-normal text-muted-foreground">{med.dosage}</span></p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{med.category} · {med.manufacturer}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-foreground">{med.revenue}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{med.unitsSold} units sold</p>
                    </div>
                  </div>
                ))}
              </div>
            </Surface>

            {/* Purchase Order Overview */}
            <Surface>
              <SectionHeading
                title="Purchase Order Overview"
                subtitle="Recently placed supplier procurement orders"
                badge={<Badge variant="outline" className="border-brand-blue/25 bg-sky-soft text-[10px] font-bold text-brand-blue">4 Active</Badge>}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1 rounded-lg px-2 text-xs font-semibold text-brand-blue hover:bg-sky-soft"
                    onClick={() => toast.info("Purchase Orders module will be available in a future update.")}
                  >
                    <span>View all</span>
                    <ArrowRight className="size-3.5" />
                  </Button>
                }
              />
              <div className="divide-y divide-border/70 px-5">
                {purchaseOrders.map((order) => (
                  <div key={order.number} className="py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-brand-blue">#{order.number}</span>
                          <span className="text-[11px] text-muted-foreground">· {order.items} items</span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold text-foreground">{order.supplier}</p>
                      </div>
                      <StatusBadge status={order.status} />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      <span>Ordered: <strong className="font-medium text-foreground">{order.date}</strong></span>
                      <span>Expected delivery: <strong className="font-medium text-foreground">{order.delivery}</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            </Surface>
          </section>

          {/* 7. Transactions & Stock Audit (Recent Sales Table & Recent Stock Movements) */}
          <section aria-label="Transactions and stock audit" className="grid min-w-0 gap-5 2xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1.15fr)]">
            {/* Recent Sales Table */}
            <Surface className="overflow-hidden">
              <SectionHeading
                title="Recent Sales"
                subtitle="Latest completed patient and OTC transactions"
                badge={<Badge variant="outline" className="border-brand-blue/25 bg-sky-soft text-[10px] font-bold text-brand-blue">Live Ledger</Badge>}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1 rounded-lg px-2 text-xs font-semibold text-brand-blue hover:bg-sky-soft"
                    onClick={() => toast.info("Sales History will be available in a future module.")}
                  >
                    <span>Full history</span>
                    <ArrowRight className="size-3.5" />
                  </Button>
                }
              />
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left">
                  <thead>
                    <tr className="border-y border-border/80 bg-background/80 text-[10px] font-bold uppercase tracking-[0.05em] text-muted-foreground">
                      <th className="px-5 py-2.5">Invoice</th>
                      <th className="px-3 py-2.5">Customer</th>
                      <th className="px-3 py-2.5">Cashier · Time</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-5 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {recentSales.map((sale) => (
                      <tr key={sale.invoice} className="text-xs transition-colors hover:bg-sky-soft/40">
                        <td className="whitespace-nowrap px-5 py-3">
                          <Button
                            variant="link"
                            className="h-auto p-0 text-xs font-bold text-brand-blue hover:underline"
                            onClick={() => setSelectedInvoice(sale)}
                          >
                            {sale.invoice}
                          </Button>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sky-soft text-[10px] font-bold text-deep-blue">
                              {sale.initials}
                            </span>
                            <span className="whitespace-nowrap font-medium text-foreground">{sale.customer}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <span className="block font-medium text-foreground">{sale.cashier}</span>
                          <span className="block text-[10px] text-muted-foreground">{sale.time}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-bold text-foreground">{sale.total}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-right">
                          <PaymentBadge status={sale.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-border/60 px-5 py-3 text-[11px] text-muted-foreground">
                <span>Showing 5 recent sales transactions</span>
                <span className="font-medium text-brand-blue">Click any invoice to view ticket</span>
              </div>
            </Surface>

            {/* Recent Stock Movements */}
            <Surface>
              <SectionHeading
                title="Recent Stock Movements"
                subtitle="Live audit trail of inventory inward, sales and discards"
                badge={<Badge variant="outline" className="border-brand-blue/25 bg-sky-soft text-[10px] font-bold text-brand-blue">Audit Log</Badge>}
              />
              <div className="divide-y divide-border/70 px-5">
                {recentStockMovements.map((move) => {
                  const isStockIn = move.type === "Stock In";
                  const isQuarantined = move.type === "Quarantined";
                  return (
                    <div key={move.id} className="py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className={cn(
                              "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
                              isStockIn
                                ? "bg-mint-soft text-success"
                                : isQuarantined
                                ? "bg-danger/10 text-danger"
                                : "bg-sky-soft text-brand-blue",
                            )}
                          >
                            {isStockIn ? (
                              <ArrowDownRight className="size-3.5" />
                            ) : isQuarantined ? (
                              <AlertTriangle className="size-3.5" />
                            ) : (
                              <ArrowUpRight className="size-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-foreground">{move.medicine}</p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">Batch {move.batch} · {move.destination}</p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold",
                            isStockIn
                              ? "bg-mint-soft text-success"
                              : isQuarantined
                              ? "bg-danger/10 text-danger"
                              : "bg-sky-soft text-brand-blue",
                          )}
                        >
                          {move.quantity}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground pl-9.5">
                        <span>{move.timestamp}</span>
                        <span>Logged by: {move.user}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Surface>
          </section>

          {/* Footer */}
          <footer className="flex flex-col gap-2 border-t border-border/80 pt-4 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">MediFlow ERP</span>
              <span>·</span>
              <span>Healthcare Pharmacy Management Suite</span>
            </div>
            <span>Operational currency: PKR (Rs.) · All data synced</span>
          </footer>
        </main>
      </div>

      {/* Quick Action Dialog */}
      <Dialog open={action !== null} onOpenChange={(open) => !open && closeAction()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[440px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">{action?.label ?? "Quick Action"}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {action?.id === "alerts"
                ? "Review pharmacy stock and expiry items requiring urgent attention."
                : "Fill in the required information below to proceed with this workflow."}
            </DialogDescription>
          </DialogHeader>
          {action?.id === "alerts" ? (
            <div className="space-y-2 py-2">
              <AlertRow title="2 Expired Batches in Storage" detail="Doxycycline (14 units) and Metformin (23 units) must be disposed." tone="danger" />
              <AlertRow title="3 Medicines Below Reorder Threshold" detail="Amoxicillin, Cetirizine, and Azithromycin require new PO." tone="warning" />
              <AlertRow title="3 Batches Expiring Within 30 Days" detail="Earliest batch (Omeprazole MF24081) expires in 8 days." tone="warning" />
            </div>
          ) : (
            <form onSubmit={handleActionSubmit} className="space-y-4 pt-1">
              {action?.fields.map((field, index) => (
                <label key={field} className="block space-y-1.5 text-xs font-semibold text-foreground">
                  <span>{field}</span>
                  {action.id === "upload" && index === 1 ? (
                    <Input aria-label={field} placeholder={field} required className="h-10 rounded-xl" />
                  ) : action.id === "upload" && index === 0 ? (
                    <Input aria-label={field} placeholder={field} required className="h-10 rounded-xl" />
                  ) : (
                    <Input
                      aria-label={field}
                      placeholder={field}
                      required
                      className="h-10 rounded-xl"
                      type={
                        field.toLowerCase().includes("price") ||
                        field.toLowerCase().includes("amount") ||
                        field.toLowerCase().includes("quantity") ||
                        field.toLowerCase().includes("items")
                          ? "number"
                          : "text"
                      }
                    />
                  )}
                </label>
              ))}
              {action?.id === "upload" && (
                <label className="block space-y-1.5 text-xs font-semibold text-foreground">
                  <span>Invoice File Attachment</span>
                  <Input aria-label="Invoice file" type="file" accept=".pdf,.png,.jpg,.jpeg" className="h-10 rounded-xl pt-2 text-xs" />
                </label>
              )}
              <DialogFooter className="pt-2">
                <DialogClose asChild>
                  <Button type="button" variant="outline" className="rounded-xl">Cancel</Button>
                </DialogClose>
                <Button type="submit" className="rounded-xl bg-brand-blue hover:bg-deep-blue text-white">Save & Continue</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Invoice Details Dialog */}
      <Dialog open={selectedInvoice !== null} onOpenChange={(open) => !open && setSelectedInvoice(null)}>
        <DialogContent className="sm:max-w-[420px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
              <span>Invoice {selectedInvoice?.invoice}</span>
              <PaymentBadge status={selectedInvoice?.status ?? "Paid"} />
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">Transaction details recorded at Central Pharmacy POS.</DialogDescription>
          </DialogHeader>
          {selectedInvoice && (
            <div className="space-y-3 py-2 text-xs">
              <DetailRow label="Customer Name" value={selectedInvoice.customer} />
              <DetailRow label="Cashier On Duty" value={selectedInvoice.cashier} />
              <DetailRow label="Timestamp" value={selectedInvoice.time} />
              <DetailRow label="Items Count" value={`${selectedInvoice.itemsCount ?? 3} items`} />
              <DetailRow label="Payment Status" value={selectedInvoice.status} />
              <div className="flex items-center justify-between border-t border-border/80 pt-3 text-sm font-bold">
                <span>Grand Total</span>
                <span className="text-brand-blue">{selectedInvoice.total}</span>
              </div>
            </div>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Help Modal */}
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">MediFlow ERP Help & Guide</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">Quick assistance for your clinical pharmacy management dashboard.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs leading-relaxed text-muted-foreground">
            <p>
              Use the sidebar to navigate between operational modules. The current view provides an integrated summary of daily sales, low stock alerts, upcoming expirations, and supplier purchase orders.
            </p>
            <p>
              For system technical assistance or user access modifications, please contact your pharmacy IT administrator.
            </p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Toaster position="bottom-right" />
    </div>
  );
}

// -------------------------------------------------------------
// UI Helper Components
// -------------------------------------------------------------

function MetricCard({ metric }: { metric: (typeof metrics)[number] }) {
  const MetricIcon = metric.icon;

  const toneClasses: Record<string, { container: string; icon: string }> = {
    blue: {
      container: "border-brand-blue/20 bg-sky-soft/90",
      icon: "text-brand-blue",
    },
    cyan: {
      container: "border-cyan-bright/30 bg-cyan-bright/15",
      icon: "text-deep-blue",
    },
    green: {
      container: "border-success/25 bg-mint-soft/90",
      icon: "text-success",
    },
    mint: {
      container: "border-success/25 bg-mint-soft/90",
      icon: "text-success",
    },
    orange: {
      container: "border-warning/30 bg-warning/15",
      icon: "text-warning",
    },
  };

  const style = toneClasses[metric.tone] ?? toneClasses.blue;

  return (
    <article className="group min-w-0 rounded-2xl border border-border/80 bg-card p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-blue/30 hover:shadow-card-hover flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-muted-foreground">{metric.label}</p>
          <p className="mt-2 text-[22px] sm:text-[24px] font-bold tracking-tight text-foreground">{metric.value}</p>
        </div>
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl border shadow-2xs transition-transform duration-200 group-hover:scale-105", style.container, style.icon)}>
          <MetricIcon className="size-[18px]" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-3.5 flex items-center justify-between border-t border-border/50 pt-2.5 text-[11px]">
        <div className="flex items-center gap-1.5 truncate">
          {metric.change && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-mint-soft px-2 py-0.5 font-bold text-success border border-success/15">
              {metric.direction === "down" ? <ArrowDownRight className="size-3" /> : <ArrowUpRight className="size-3" />}
              {metric.change}
            </span>
          )}
          <span className="truncate text-muted-foreground">{metric.detail}</span>
        </div>
        <MiniSparkline data={metric.sparkline} tone={metric.tone} />
      </div>
    </article>
  );
}

function MiniSparkline({ data, tone }: { data: number[]; tone: string }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const width = 76;
  const height = 24;
  const padding = 2;

  const points = data.map((val, idx) => {
    const x = padding + (idx / (data.length - 1)) * (width - padding * 2);
    const y = height - padding - ((val - min) / range) * (height - padding * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const pathD = `M ${points.join(" L ")}`;
  const areaD = `M ${points[0]} L ${points.join(" L ")} L ${width - padding},${height} L ${padding},${height} Z`;

  const strokeColors: Record<string, string> = {
    blue: "var(--brand-blue)",
    cyan: "var(--cyan-bright)",
    green: "var(--success)",
    mint: "var(--success)",
    orange: "var(--warning)",
  };

  const stroke = strokeColors[tone] ?? "var(--brand-blue)";
  const gradientId = `spark-${tone}`;

  return (
    <div className="relative shrink-0 overflow-hidden" style={{ width, height }}>
      <svg width={width} height={height} className="overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={0.25} />
            <stop offset="100%" stopColor={stroke} stopOpacity={0.0} />
          </linearGradient>
        </defs>
        <path d={areaD} fill={`url(#${gradientId})`} />
        <path d={pathD} fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function QuickActionButton({
  item,
  onSelect,
}: {
  item: (typeof quickActions)[number];
  onSelect: () => void;
}) {
  const ActionIcon = item.icon;

  const toneBg: Record<string, string> = {
    blue: "bg-brand-blue/10 text-brand-blue border-brand-blue/20",
    cyan: "bg-cyan-bright/15 text-deep-blue border-cyan-bright/25",
    mint: "bg-mint-soft text-success border-success/20",
    indigo: "bg-sky-soft text-brand-blue border-brand-blue/20",
    sky: "bg-sky-soft/90 text-deep-blue border-sky-200/60",
    orange: "bg-warning/15 text-warning border-warning/25",
  };

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative flex h-auto min-h-[60px] w-full items-center gap-3 rounded-xl border border-border/80 bg-card p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-blue/35 hover:bg-sky-soft/25 hover:shadow-card-hover active:scale-[0.99]"
    >
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl border shadow-2xs transition-transform duration-200 group-hover:scale-105", toneBg[item.tone])}>
        <ActionIcon className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold text-foreground transition-colors group-hover:text-deep-blue">
          {item.label}
        </span>
        <span className="block truncate text-[10px] text-muted-foreground">{item.subtitle}</span>
      </div>
      <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-hover:text-brand-blue" />
    </button>
  );
}

function MedicalWelcomeIllustration() {
  return (
    <div className="relative hidden shrink-0 items-center justify-center lg:flex" aria-hidden="true">
      <div className="relative flex size-20 items-center justify-center rounded-2xl border border-brand-blue/20 bg-card/85 shadow-card backdrop-blur-sm">
        <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-brand-blue/15 to-cyan-bright/20 blur-sm" />
        <svg viewBox="0 0 72 72" className="relative size-14 drop-shadow-sm">
          <defs>
            <linearGradient id="medCrossGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--brand-blue)" />
              <stop offset="100%" stopColor="var(--cyan-bright)" />
            </linearGradient>
            <linearGradient id="pillGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--cyan-bright)" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>
          <rect x="29" y="14" width="14" height="44" rx="4" fill="url(#medCrossGrad)" fillOpacity="0.18" />
          <rect x="14" y="29" width="44" height="14" rx="4" fill="url(#medCrossGrad)" fillOpacity="0.18" />
          <path
            d="M 16 36 L 27 36 L 31 22 L 37 50 L 42 32 L 46 38 L 56 36"
            fill="none"
            stroke="url(#medCrossGrad)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g transform="translate(42, 12) rotate(35)">
            <rect x="0" y="0" width="16" height="8" rx="4" fill="url(#pillGrad)" opacity="0.9" />
            <path d="M 8 0 L 8 8" stroke="#ffffff" strokeWidth="1" strokeOpacity="0.8" />
          </g>
          <circle cx="18" cy="18" r="2.5" fill="var(--cyan-bright)" opacity="0.8" />
          <circle cx="54" cy="54" r="2" fill="var(--brand-blue)" opacity="0.6" />
        </svg>
      </div>
    </div>
  );
}

function Surface({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("min-w-0 rounded-2xl border border-border/80 bg-card p-0 shadow-card transition-all duration-200 hover:shadow-card-hover", className)}>
      {children}
    </section>
  );
}

function SectionHeading({
  title,
  subtitle,
  badge,
  action,
}: {
  title: string;
  subtitle: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[68px] items-start justify-between gap-3 border-b border-border/60 px-5 pb-3.5 pt-5 sm:px-6">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-bold text-foreground">{title}</h2>
          {badge}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const classes: Record<string, string> = {
    Ordered: "border-brand-blue/30 bg-sky-soft text-deep-blue",
    "Partially Received": "border-warning/30 bg-warning/10 text-warning",
    Completed: "border-success/30 bg-mint-soft text-success",
  };
  return <Badge variant="outline" className={cn("shrink-0 px-2.5 py-0.5 text-[10px] font-bold rounded-full", classes[status] ?? "")}>{status}</Badge>;
}

function PaymentBadge({ status }: { status: Sale["status"] }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
        status === "Paid" ? "border-success/30 bg-mint-soft text-success" : "border-warning/30 bg-warning/10 text-warning",
      )}
    >
      {status}
    </Badge>
  );
}

function NotificationItem({
  title,
  description,
  tone,
}: {
  title: string;
  description: string;
  tone: "warning" | "danger" | "success";
}) {
  const toneClass =
    tone === "danger"
      ? "bg-danger/10 text-danger border border-danger/20"
      : tone === "success"
      ? "bg-mint-soft text-success border border-success/20"
      : "bg-warning/10 text-warning border border-warning/20";

  return (
    <DropdownMenuItem className="cursor-default items-start gap-2.5 rounded-xl px-2.5 py-2.5 focus:bg-background">
      <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg", toneClass)}>
        {tone === "success" ? <Check className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-foreground">{title}</span>
        <span className="mt-0.5 block text-[11px] leading-4 text-muted-foreground">{description}</span>
      </span>
    </DropdownMenuItem>
  );
}

function AlertRow({ title, detail, tone }: { title: string; detail: string; tone: "danger" | "warning" }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-card p-3 shadow-2xs">
      <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border", tone === "danger" ? "bg-danger/10 text-danger border-danger/20" : "bg-warning/10 text-warning border-warning/20")}>
        <AlertTriangle className="size-3.5" />
      </span>
      <div>
        <p className="text-xs font-bold text-foreground">{title}</p>
        <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-0.5">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-semibold text-foreground">{value}</span>
    </div>
  );
}

function formatCompactCurrency(value: number) {
  if (value >= 1_000_000) return `Rs. ${(value / 1_000_000).toFixed(1)}m`;
  if (value >= 1_000) return `Rs. ${(value / 1_000).toFixed(0)}k`;
  return `Rs. ${value}`;
}
