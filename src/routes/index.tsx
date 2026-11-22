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
  CalendarDays,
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
  Search,
  Settings,
  ShoppingCart,
  Tag,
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
  tone: string;
}[] = [
  {
    label: "Today's Sales",
    value: "Rs. 85,400",
    detail: "compared to yesterday",
    change: "+12.5%",
    direction: "up",
    icon: WalletCards,
    tone: "blue",
  },
  {
    label: "Monthly Revenue",
    value: "Rs. 12,45,800",
    detail: "compared to last month",
    change: "+8.2%",
    direction: "up",
    icon: CreditCard,
    tone: "cyan",
  },
  {
    label: "Estimated Gross Profit",
    value: "Rs. 2,18,400",
    detail: "this month",
    change: "+5.4%",
    direction: "up",
    icon: Activity,
    tone: "green",
  },
  {
    label: "Total Medicines",
    value: "1,248",
    detail: "42 nearing expiry",
    icon: Pill,
    tone: "mint",
  },
  {
    label: "Inventory Valuation",
    value: "Rs. 18,75,000",
    detail: "across all medicines",
    icon: Package,
    tone: "blue",
  },
  {
    label: "Pending Purchase Orders",
    value: "07",
    detail: "3 expected this week",
    icon: ClipboardList,
    tone: "orange",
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
  { name: "Tablets", amount: 38, color: "var(--chart-1)" },
  { name: "Capsules", amount: 24, color: "var(--chart-2)" },
  { name: "Syrups", amount: 18, color: "var(--chart-3)" },
  { name: "Injections", amount: 12, color: "var(--chart-4)" },
  { name: "Other", amount: 8, color: "var(--chart-5)" },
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
  },
  {
    invoice: "INV-10481",
    customer: "Bilal Ahmed",
    initials: "BA",
    cashier: "M. Raza",
    time: "Today, 10:28 AM",
    total: "Rs. 2,140",
    status: "Paid",
  },
  {
    invoice: "INV-10480",
    customer: "Sara Hussain",
    initials: "SH",
    cashier: "S. Khan",
    time: "Today, 10:15 AM",
    total: "Rs. 7,620",
    status: "Pending",
  },
  {
    invoice: "INV-10479",
    customer: "Usman Ali",
    initials: "UA",
    cashier: "F. Iqbal",
    time: "Today, 09:54 AM",
    total: "Rs. 1,375",
    status: "Paid",
  },
];

const quickActions: {
  id: string;
  label: string;
  icon: LucideIcon;
  fields: string[];
}[] = [
  { id: "sale", label: "New Sale", icon: ShoppingCart, fields: ["Customer name", "Sale amount"] },
  { id: "medicine", label: "Add Medicine", icon: Pill, fields: ["Medicine name", "Category", "Selling price"] },
  { id: "stock", label: "Manual Stock Entry", icon: PackagePlus, fields: ["Medicine name", "Quantity to add", "Batch number"] },
  { id: "purchase", label: "Create Purchase Order", icon: ClipboardList, fields: ["Supplier", "Number of items", "Expected delivery"] },
  { id: "upload", label: "Upload Supplier Invoice", icon: FileText, fields: ["Supplier name", "Invoice number"] },
  { id: "alerts", label: "View Alerts", icon: AlertTriangle, fields: [] },
];

const searchItems = [
  { label: "Amoxicillin 500 mg", detail: "Medicine · Low stock", icon: Pill },
  { label: "Cetirizine 10 mg", detail: "Medicine · Low stock", icon: Pill },
  { label: "Omeprazole 20 mg", detail: "Batch MF24081 · Expires soon", icon: Clock3 },
  { label: "INV-10482", detail: "Sale · Ayesha Malik", icon: FileText },
  { label: "PO-2026-0184", detail: "Purchase order · Ordered", icon: ClipboardList },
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
    toast.success(`${action.label} is ready for review.`);
    closeAction();
  };

  const handleRefresh = () => {
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 600);
    toast.success("Dashboard refreshed.");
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
    <div className="min-h-screen bg-background text-foreground">
      {mobileNavOpen && (
        <Button
          variant="ghost"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 h-full w-full rounded-none bg-foreground/20 hover:bg-foreground/20 md:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[256px] flex-col border-r border-border bg-card transition-[width,transform] duration-200",
          collapsed && "md:w-[78px]",
          mobileNavOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
      >
        <div className="flex h-[72px] shrink-0 items-center gap-3 border-b border-border px-5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-blue text-primary-foreground">
            <Plus className="size-5 stroke-[2.5]" aria-hidden="true" />
          </div>
          <div className={cn("min-w-0", collapsed && "md:hidden")}>
            <div className="truncate text-[15px] font-semibold leading-5 text-foreground">MediFlow</div>
            <div className="text-[11px] leading-4 text-muted-foreground">PHARMACY ERP</div>
          </div>
        </div>

        <nav aria-label="Main navigation" className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          {navigationGroups.map((group) => (
            <div className="mb-5" key={group.label}>
              <div className={cn("mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground", collapsed && "md:hidden")}>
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
                        "h-9 w-full justify-start gap-3 rounded-md px-3 text-[13px] font-medium text-muted-foreground hover:bg-sky-soft hover:text-deep-blue",
                        collapsed && "md:justify-center md:px-0",
                        active && "border-l-2 border-brand-blue bg-sky-soft text-deep-blue hover:bg-sky-soft",
                      )}
                    >
                      <ItemIcon className="size-[17px] shrink-0" aria-hidden="true" />
                      <span className={cn("truncate", collapsed && "md:hidden")}>{item.label}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className={cn("shrink-0 border-t border-border p-4", collapsed && "md:hidden")}>
          <div className="flex items-center gap-2.5 rounded-md bg-mint-soft px-3 py-2.5">
            <span className="size-2 rounded-full bg-success" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-foreground">All systems healthy</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Last sync · just now</p>
            </div>
          </div>
        </div>
      </aside>

      <div className={cn("min-h-screen transition-[padding] duration-200", collapsed ? "md:pl-[78px]" : "md:pl-[256px]")}>
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6 lg:px-8">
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
            className="hidden shrink-0 md:inline-flex"
            onClick={() => setCollapsed((current) => !current)}
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
          </Button>

          <div className="hidden min-w-0 items-center gap-2 text-[13px] sm:flex">
            <span className="text-muted-foreground">Overview</span>
            <span className="text-border">/</span>
            <span className="truncate font-medium text-foreground">Dashboard</span>
          </div>

          <div className="relative ml-auto w-full max-w-[380px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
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
              className="h-9 border-border bg-background pl-9 pr-9 text-sm placeholder:text-muted-foreground/80"
            />
            {searchText && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Clear search"
                onClick={() => setSearchText("")}
                className="absolute right-1 top-1/2 size-7 -translate-y-1/2"
              >
                <X className="size-3.5" />
              </Button>
            )}
            {searchText.trim() && (
              <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-lg border border-border bg-popover p-2 shadow-soft">
                <p className="px-2 pb-1 pt-1 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Quick results</p>
                {visibleSearchItems.length ? (
                  visibleSearchItems.map((result) => {
                    const ResultIcon = result.icon;
                    return (
                      <Button
                        type="button"
                        variant="ghost"
                        key={result.label}
                        onClick={() => handleSearchResult(result.label)}
                        className="h-auto w-full justify-start gap-3 rounded-md px-2 py-2 text-left"
                      >
                        <ResultIcon className="size-4 shrink-0 text-brand-blue" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-medium text-foreground">{result.label}</span>
                          <span className="block truncate text-[11px] font-normal text-muted-foreground">{result.detail}</span>
                        </span>
                      </Button>
                    );
                  })
                ) : (
                  <p className="px-2 py-3 text-xs text-muted-foreground">No matching records.</p>
                )}
              </div>
            )}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Notifications, 3 unread" className="relative shrink-0">
                <Bell className="size-[18px]" />
                <span className="absolute right-1.5 top-1.5 size-2 rounded-full border-2 border-card bg-danger" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[320px] p-2">
              <DropdownMenuLabel className="flex items-center justify-between px-2 py-2 text-sm">
                Notifications <Badge className="border-transparent bg-sky-soft text-brand-blue">3 new</Badge>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <NotificationItem title="Low stock alert" description="Azithromycin 250 mg · 9 units left" tone="warning" />
              <NotificationItem title="Expiry approaching" description="Omeprazole batch MF24081 · 8 days" tone="danger" />
              <NotificationItem title="Purchase order updated" description="PO-2026-0181 was partially received" tone="success" />
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setAction(quickActions[5] ?? null)} className="justify-center text-xs font-medium text-brand-blue">
                Open alerts center
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="ghost" size="icon" aria-label="Help and support" className="hidden shrink-0 sm:inline-flex" onClick={() => setHelpOpen(true)}>
            <CircleHelp className="size-[18px]" />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-10 shrink-0 gap-2 rounded-md px-1.5 sm:px-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-sky-soft text-xs font-semibold text-deep-blue">DP</span>
                <span className="hidden text-left sm:block">
                  <span className="block text-xs font-medium leading-4 text-foreground">Dr. Pharmacist</span>
                  <span className="block text-[10px] leading-4 text-muted-foreground">Admin / Pharmacist</span>
                </span>
                <ChevronDown className="hidden size-3.5 text-muted-foreground sm:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>Dr. Pharmacist</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => toast.info("Profile settings will be available in a future module.")}>Profile settings</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toast.info("Pharmacy settings will be available in a future module.")}>Pharmacy settings</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="mx-auto max-w-[1600px] space-y-6 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
          <section className="dashboard-welcome relative overflow-hidden rounded-lg border border-brand-blue/15 px-5 py-5 sm:px-7 sm:py-6">
            <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
              <div className="min-w-0">
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-md border border-brand-blue/15 bg-card/75 px-2.5 py-1 text-[11px] font-medium text-deep-blue">
                  <HeartPulse className="size-3.5 text-brand-blue" aria-hidden="true" />
                  Pharmacy overview
                </div>
                <h1 className="text-[25px] font-semibold leading-tight text-foreground sm:text-[29px]">Good Morning, Dr. Pharmacist</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">Here's what's happening with your pharmacy today.</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5 text-brand-blue" />{currentDate}</span>
                  <span className="inline-flex items-center gap-1.5"><Home className="size-3.5 text-brand-blue" />Central Pharmacy · Lahore</span>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="h-9 gap-2 border-border bg-card/90 px-3 text-xs font-medium">
                      <CalendarDays className="size-3.5 text-brand-blue" />{dateRange}<ChevronDown className="size-3.5 text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {["Today", "Last 7 days", "This month", "Custom dates"].map((range) => (
                      <DropdownMenuItem key={range} onSelect={() => setDateRange(range)}>
                        {dateRange === range && <Check className="size-3.5 text-brand-blue" />}{range}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="outline" size="icon" aria-label="Refresh dashboard" title="Refresh dashboard" className="size-9 border-border bg-card/90" onClick={handleRefresh}>
                  <Activity className={cn("size-4 text-brand-blue", refreshing && "animate-pulse")} />
                </Button>
              </div>
            </div>
          </section>

          <section aria-labelledby="quick-actions-heading">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 id="quick-actions-heading" className="text-sm font-semibold text-foreground">Quick actions</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Common pharmacy workflows</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {quickActions.map((item) => {
                const ActionIcon = item.icon;
                return (
                  <Button
                    key={item.id}
                    type="button"
                    variant="outline"
                    onClick={() => setAction(item)}
                    className="h-auto min-h-[54px] justify-start gap-2.5 border-border bg-card px-3 py-2.5 text-left text-xs font-medium leading-4 text-foreground shadow-none hover:border-brand-blue/25 hover:bg-sky-soft/60 hover:text-deep-blue"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sky-soft text-brand-blue"><ActionIcon className="size-4" /></span>
                    <span className="whitespace-normal">{item.label}</span>
                  </Button>
                );
              })}
            </div>
          </section>

          <section aria-label="Pharmacy performance" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {metrics.map((metric) => <MetricCard key={metric.label} metric={metric} />)}
          </section>

          <section aria-label="Sales analytics" className="grid min-w-0 gap-4 2xl:grid-cols-[minmax(0,1.75fr)_minmax(300px,0.9fr)]">
            <Surface>
              <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-1 pt-5 sm:px-6">
                <div>
                  <h2 className="text-[15px] font-semibold text-foreground">Sales Overview</h2>
                  <p className="mt-1 text-xs text-muted-foreground">Revenue movement · {dateRange.toLowerCase()}</p>
                </div>
                <div className="flex items-center gap-0.5 rounded-md bg-background p-1">
                  {(["Daily", "Weekly", "Monthly", "Yearly"] as ChartRange[]).map((range) => (
                    <Button
                      type="button"
                      key={range}
                      variant={chartRange === range ? "secondary" : "ghost"}
                      onClick={() => setChartRange(range)}
                      className={cn("h-7 rounded px-2 text-[11px]", chartRange === range && "bg-card text-brand-blue shadow-sm")}
                    >
                      {range}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2 px-5 pt-2 text-xs text-muted-foreground sm:px-6">
                <span className="size-2 rounded-full bg-brand-blue" /> Revenue
                <span className="ml-1 font-medium text-foreground">Rs. {chartData[chartRange][chartData[chartRange].length - 1]?.revenue.toLocaleString("en-PK")}</span>
                <span className="ml-auto inline-flex items-center gap-1 text-success"><ArrowUpRight className="size-3.5" />12.5%</span>
              </div>
              <div className="h-[270px] w-full px-1 pb-4 pt-2 sm:h-[300px] sm:px-3">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData[chartRange]} margin={{ top: 12, right: 18, left: 6, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--brand-blue)" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="var(--brand-blue)" stopOpacity={0.015} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} dy={9} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={formatCompactCurrency} width={72} />
                    <Tooltip
                      cursor={{ stroke: "var(--brand-blue)", strokeDasharray: "4 4" }}
                      formatter={(value) => [`Rs. ${Number(value).toLocaleString("en-PK")}`, "Revenue"]}
                      contentStyle={{ border: "1px solid var(--border)", borderRadius: "8px", background: "var(--popover)", color: "var(--popover-foreground)", boxShadow: "var(--elevation-soft)", fontSize: "12px" }}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="var(--brand-blue)" strokeWidth={2.5} fill="url(#salesGradient)" activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)", fill: "var(--brand-blue)" }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Surface>

            <Surface>
              <div className="px-5 pb-0 pt-5 sm:px-6">
                <h2 className="text-[15px] font-semibold text-foreground">Sales by Category</h2>
                <p className="mt-1 text-xs text-muted-foreground">Share of today's transactions</p>
              </div>
              <div className="grid grid-cols-[minmax(140px,0.9fr)_minmax(100px,1fr)] items-center gap-1 px-3 pb-5 pt-2 sm:px-5">
                <div className="relative h-[220px] min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={categorySales} dataKey="amount" nameKey="name" innerRadius="66%" outerRadius="88%" paddingAngle={3} stroke="none">
                        {categorySales.map((category) => <Cell key={category.name} fill={category.color} />)}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value}%`, "Sales share"]} contentStyle={{ border: "1px solid var(--border)", borderRadius: "8px", background: "var(--popover)", color: "var(--popover-foreground)", boxShadow: "var(--elevation-soft)", fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[22px] font-semibold text-foreground">100%</span>
                    <span className="text-[10px] text-muted-foreground">category mix</span>
                  </div>
                </div>
                <div className="space-y-3 pr-2">
                  {categorySales.map((category) => (
                    <div key={category.name} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-2 text-muted-foreground"><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />{category.name}</span>
                      <span className="font-medium text-foreground">{category.amount}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </Surface>
          </section>

          <section aria-label="Inventory insights" className="grid min-w-0 gap-4 xl:grid-cols-3">
            <Surface>
              <SectionHeading title="Low Stock Medicines" subtitle="Items below their reorder threshold" action={<Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs text-brand-blue" onClick={() => setAction(quickActions[3] ?? null)}>Create PO<ArrowRight className="size-3.5" /></Button>} />
              <div className="divide-y divide-border px-5">
                {lowStock.map((item) => {
                  const stockLevel = Math.round((item.quantity / item.minimum) * 100);
                  return (
                    <div key={item.name} className="py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-foreground">{item.name}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground">{item.category}</p>
                        </div>
                        <Badge variant="outline" className="shrink-0 border-warning/25 bg-warning/10 px-2 text-[10px] font-medium text-warning">Low stock</Badge>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-3 text-[11px]">
                        <span className="text-muted-foreground">On hand <strong className="font-semibold text-foreground">{item.quantity}</strong> / {item.minimum}</span>
                        <span className="text-muted-foreground">{stockLevel}%</span>
                      </div>
                      <Progress value={stockLevel} className="mt-2 h-1.5 bg-warning/15" />
                    </div>
                  );
                })}
              </div>
            </Surface>

            <Surface>
              <SectionHeading title="Expiring Medicines" subtitle="Upcoming batch expiries" action={<Badge variant="outline" className="border-warning/25 bg-warning/10 text-[10px] font-medium text-warning">3 batches</Badge>} />
              <div className="divide-y divide-border px-5">
                {expiringItems.map((item) => (
                  <div className="py-3.5" key={item.batch}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">{item.name}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">Batch {item.batch} · {item.quantity} units</p>
                      </div>
                      <Badge variant="outline" className={cn("shrink-0 px-2 text-[10px] font-medium", item.days <= 10 ? "border-danger/20 bg-danger/10 text-danger" : "border-warning/20 bg-warning/10 text-warning")}>{item.days} days</Badge>
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">Expires {item.expiry}</p>
                  </div>
                ))}
              </div>
            </Surface>

            <Surface>
              <SectionHeading title="Expired Stock" subtitle="Remove from sale immediately" action={<Badge variant="outline" className="border-danger/20 bg-danger/10 text-[10px] font-medium text-danger">Critical</Badge>} />
              <div className="divide-y divide-border px-5">
                {expiredItems.map((item) => (
                  <div className="py-3.5" key={item.batch}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">{item.name}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">Batch {item.batch} · {item.quantity} units</p>
                      </div>
                      <Badge variant="outline" className="shrink-0 border-danger/20 bg-danger/10 px-2 text-[10px] font-medium text-danger">Expired</Badge>
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">Expiry date <span className="font-medium text-danger">{item.expiry}</span></p>
                  </div>
                ))}
              </div>
              <div className="mx-5 mb-4 flex items-start gap-2 rounded-md bg-danger/5 px-3 py-2.5 text-[11px] leading-4 text-muted-foreground">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-danger" />
                Isolate expired batches and record their disposal.
              </div>
            </Surface>
          </section>

          <section aria-label="Purchasing and recent sales" className="grid min-w-0 gap-4 2xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1.85fr)]">
            <Surface className="min-w-0">
              <SectionHeading
                title="Purchase Orders"
                subtitle="Recently updated orders"
                action={<Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs text-brand-blue" onClick={() => toast.info("Purchase Orders will be available in a future module.")}>View all<ArrowRight className="size-3.5" /></Button>}
              />
              <div className="divide-y divide-border px-5">
                {purchaseOrders.map((order) => (
                  <div key={order.number} className="py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-brand-blue">#{order.number}</p>
                        <p className="mt-1 truncate text-xs text-foreground">{order.supplier}</p>
                      </div>
                      <StatusBadge status={order.status} />
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
                      <span>Ordered {order.date}</span><span>Expected {order.delivery}</span><span>{order.items} items</span>
                    </div>
                  </div>
                ))}
              </div>
            </Surface>

            <Surface className="min-w-0 overflow-hidden">
              <SectionHeading
                title="Recent Sales"
                subtitle="Latest completed transactions"
                action={<Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs text-brand-blue" onClick={() => toast.info("Sales History will be available in a future module.")}>Sales history<ArrowRight className="size-3.5" /></Button>}
              />
              <div className="overflow-x-auto">
                <table className="w-full min-w-[670px] border-collapse text-left">
                  <thead>
                    <tr className="border-y border-border bg-background/70 text-[10px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
                      <th className="px-5 py-2.5">Invoice</th>
                      <th className="px-3 py-2.5">Customer</th>
                      <th className="px-3 py-2.5">Cashier · Date</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-5 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentSales.map((sale) => (
                      <tr key={sale.invoice} className="text-xs transition-colors hover:bg-sky-soft/35">
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <Button variant="link" className="h-auto p-0 text-xs font-medium text-brand-blue" onClick={() => setSelectedInvoice(sale)}>{sale.invoice}</Button>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-soft text-[9px] font-semibold text-deep-blue">{sale.initials}</span>
                            <span className="whitespace-nowrap font-medium text-foreground">{sale.customer}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5">
                          <span className="block text-foreground">{sale.cashier}</span>
                          <span className="mt-0.5 block text-[10px] text-muted-foreground">{sale.time}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-right font-medium text-foreground">{sale.total}</td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right"><PaymentBadge status={sale.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between gap-3 px-5 py-3 text-[11px] text-muted-foreground">
                <span>Showing 4 recent transactions</span>
                <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-[11px] text-brand-blue" onClick={() => toast.info("Sales History will be available in a future module.")}>View all<ArrowRight className="size-3" /></Button>
              </div>
            </Surface>
          </section>

          <footer className="flex flex-col gap-1 border-t border-border pt-4 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>MediFlow ERP <span aria-hidden="true">·</span> Pharmacy operations at a glance</span>
            <span>Sample dashboard data · PKR</span>
          </footer>
        </main>
      </div>

      <Dialog open={action !== null} onOpenChange={(open) => !open && closeAction()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{action?.label ?? "Quick action"}</DialogTitle>
            <DialogDescription>
              {action?.id === "alerts" ? "Review the items that need attention at your pharmacy." : "Enter the details below to prepare this action."}
            </DialogDescription>
          </DialogHeader>
          {action?.id === "alerts" ? (
            <div className="space-y-2 py-1">
              <AlertRow title="2 expired batches" detail="Remove expired stock from active inventory." tone="danger" />
              <AlertRow title="3 medicines below minimum" detail="Review low-stock items before the next order." tone="warning" />
              <AlertRow title="3 batches expiring soon" detail="The earliest batch expires in 8 days." tone="warning" />
            </div>
          ) : (
            <form onSubmit={handleActionSubmit} className="space-y-4">
              {action?.fields.map((field, index) => (
                <label key={field} className="block space-y-1.5 text-xs font-medium text-foreground">
                  {field}
                  {action.id === "upload" && index === 1 ? (
                    <Input aria-label={field} placeholder={field} required className="h-10" />
                  ) : action.id === "upload" && index === 0 ? (
                    <Input aria-label={field} placeholder={field} required className="h-10" />
                  ) : (
                    <Input aria-label={field} placeholder={field} required className="h-10" type={field.toLowerCase().includes("price") || field.toLowerCase().includes("amount") || field.toLowerCase().includes("quantity") || field.toLowerCase().includes("items") ? "number" : "text"} />
                  )}
                </label>
              ))}
              {action?.id === "upload" && (
                <label className="block space-y-1.5 text-xs font-medium text-foreground">
                  Invoice file
                  <Input aria-label="Invoice file" type="file" accept=".pdf,.png,.jpg,.jpeg" className="h-10 pt-2 text-xs" />
                </label>
              )}
              <DialogFooter className="pt-2">
                <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
                <Button type="submit">Continue</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={selectedInvoice !== null} onOpenChange={(open) => !open && setSelectedInvoice(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Invoice {selectedInvoice?.invoice}</DialogTitle>
            <DialogDescription>Transaction details for this pharmacy sale.</DialogDescription>
          </DialogHeader>
          {selectedInvoice && (
            <div className="space-y-3 py-1">
              <DetailRow label="Customer" value={selectedInvoice.customer} />
              <DetailRow label="Cashier" value={selectedInvoice.cashier} />
              <DetailRow label="Date" value={selectedInvoice.time} />
              <DetailRow label="Payment" value={selectedInvoice.status} />
              <div className="flex items-center justify-between border-t border-border pt-3 text-sm font-semibold"><span>Total</span><span>{selectedInvoice.total}</span></div>
            </div>
          )}
          <DialogFooter><DialogClose asChild><Button variant="outline">Close</Button></DialogClose></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>MediFlow help</DialogTitle>
            <DialogDescription>Quick support for your pharmacy dashboard.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Use the left menu to open a pharmacy module. Items marked for future release are navigation placeholders in this dashboard preview.</p>
            <p>For assistance, contact your MediFlow administrator.</p>
          </div>
          <DialogFooter><DialogClose asChild><Button variant="outline">Close</Button></DialogClose></DialogFooter>
        </DialogContent>
      </Dialog>

      <Toaster position="bottom-right" />
    </div>
  );
}

function MetricCard({ metric }: { metric: (typeof metrics)[number] }) {
  const MetricIcon = metric.icon;
  const toneClasses: Record<string, string> = {
    blue: "bg-sky-soft text-brand-blue",
    cyan: "bg-cyan-bright/15 text-deep-blue",
    green: "bg-mint-soft text-success",
    mint: "bg-mint-soft text-success",
    orange: "bg-warning/15 text-warning",
  };
  return (
    <article className="min-w-0 rounded-lg border border-border bg-card p-4 shadow-soft transition-shadow hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-muted-foreground">{metric.label}</p>
          <p className="mt-2 text-[21px] font-semibold leading-7 text-foreground sm:text-[23px]">{metric.value}</p>
        </div>
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-md", toneClasses[metric.tone])}>
          <MetricIcon className="size-[17px]" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-3 flex min-h-5 flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px]">
        {metric.change && <span className="inline-flex items-center gap-0.5 font-semibold text-success">{metric.direction === "down" ? <ArrowDownRight className="size-3" /> : <ArrowUpRight className="size-3" />}{metric.change}</span>}
        <span className="text-muted-foreground">{metric.detail}</span>
      </div>
    </article>
  );
}

function Surface({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn("min-w-0 rounded-lg border border-border bg-card shadow-soft", className)}>{children}</section>;
}

function SectionHeading({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-[76px] items-start justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const classes: Record<string, string> = {
    Ordered: "border-brand-blue/20 bg-sky-soft text-deep-blue",
    "Partially Received": "border-warning/20 bg-warning/10 text-warning",
    Completed: "border-success/20 bg-mint-soft text-success",
  };
  return <Badge variant="outline" className={cn("shrink-0 px-2 py-0.5 text-[10px] font-medium", classes[status] ?? "")}>{status}</Badge>;
}

function PaymentBadge({ status }: { status: Sale["status"] }) {
  return <Badge variant="outline" className={cn("px-2 py-0.5 text-[10px] font-medium", status === "Paid" ? "border-success/20 bg-mint-soft text-success" : "border-warning/20 bg-warning/10 text-warning")}>{status}</Badge>;
}

function NotificationItem({ title, description, tone }: { title: string; description: string; tone: "warning" | "danger" | "success" }) {
  const toneClass = tone === "danger" ? "bg-danger/10 text-danger" : tone === "success" ? "bg-mint-soft text-success" : "bg-warning/10 text-warning";
  return (
    <DropdownMenuItem className="cursor-default items-start gap-2.5 rounded-md px-2 py-2.5 focus:bg-background">
      <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md", toneClass)}>
        {tone === "success" ? <Check className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-medium text-foreground">{title}</span>
        <span className="mt-0.5 block text-[11px] leading-4 text-muted-foreground">{description}</span>
      </span>
    </DropdownMenuItem>
  );
}

function AlertRow({ title, detail, tone }: { title: string; detail: string; tone: "danger" | "warning" }) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-border p-3">
      <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md", tone === "danger" ? "bg-danger/10 text-danger" : "bg-warning/10 text-warning")}><AlertTriangle className="size-3.5" /></span>
      <div><p className="text-xs font-medium text-foreground">{title}</p><p className="mt-1 text-[11px] leading-4 text-muted-foreground">{detail}</p></div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-4 text-xs"><span className="text-muted-foreground">{label}</span><span className="text-right font-medium text-foreground">{value}</span></div>;
}

function formatCompactCurrency(value: number) {
  if (value >= 1_000_000) return `Rs. ${(value / 1_000_000).toFixed(1)}m`;
  if (value >= 1_000) return `Rs. ${(value / 1_000).toFixed(0)}k`;
  return `Rs. ${value}`;
}
