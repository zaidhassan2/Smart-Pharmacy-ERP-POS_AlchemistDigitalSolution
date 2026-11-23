import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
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
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  Clock3,
  CreditCard,
  FileText,
  HeartPulse,
  Home,
  MapPin,
  Package,
  PackageCheck,
  PackagePlus,
  Pill,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  Truck,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Medicine, PurchaseOrder, SaleTransaction } from "@/types/pharmacy";
import {
  dashboardApi,
  errorMessage,
  isApiMode,
  type ApiDashboardOverview,
} from "@/lib/api-endpoints";

type ChartRange = "Daily" | "Weekly" | "Monthly" | "Yearly";

interface DashboardViewProps {
  onNavigateView: (view: string) => void;
  medicines: Medicine[];
  purchaseOrders: PurchaseOrder[];
  sales: SaleTransaction[];
  apiMode?: boolean;
  userName?: string | undefined;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function formatMoney(value: number, currency = "PKR"): string {
  return `${currency} ${value.toLocaleString(undefined, {
    maximumFractionDigits: 0,
  })}`;
}

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function shortMonth(period: string): string {
  const [year, month] = period.split("-").map(Number);
  if (!year || !month) return period;
  return new Date(year, month - 1, 1).toLocaleDateString("en-GB", { month: "short" });
}

export function DashboardView({
  onNavigateView,
  medicines,
  purchaseOrders,
  sales,
  apiMode = isApiMode(),
  userName,
}: DashboardViewProps) {
  const [chartRange, setChartRange] = useState<ChartRange>("Daily");
  const [dateRange, setDateRange] = useState("Today");
  const [refreshing, setRefreshing] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<SaleTransaction | null>(null);
  const [overview, setOverview] = useState<ApiDashboardOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(apiMode);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!apiMode) return;
    setLoadingOverview(true);
    setOverviewError(null);
    try {
      setOverview(await dashboardApi.overview());
    } catch (error) {
      setOverviewError(errorMessage(error));
    } finally {
      setLoadingOverview(false);
    }
  }, [apiMode]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const currentDate = new Intl.DateTimeFormat("en-PK", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  const demoChartData: Record<ChartRange, { label: string; revenue: number }[]> = {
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

  const apiChartData = useMemo<Record<ChartRange, { label: string; revenue: number }[]>>(() => {
    const datedSales = sales
      .map((sale) => ({ date: new Date(sale.timestamp), amount: sale.netTotal }))
      .filter((entry) => !Number.isNaN(entry.date.getTime()));

    const todayStart = startOfLocalDay(new Date());
    const daily = Array.from({ length: 7 }, (_, index) => {
      const dayStart = todayStart - (6 - index) * DAY_MS;
      const dayEnd = dayStart + DAY_MS;
      const revenue = datedSales
        .filter((entry) => entry.date.getTime() >= dayStart && entry.date.getTime() < dayEnd)
        .reduce((sum, entry) => sum + entry.amount, 0);
      return {
        label: new Date(dayStart).toLocaleDateString("en-GB", { weekday: "short" }),
        revenue,
      };
    });

    const weekly = Array.from({ length: 4 }, (_, index) => {
      const weekEnd = todayStart + DAY_MS;
      const weekStart = weekEnd - (4 - index) * 7 * DAY_MS;
      const revenue = datedSales
        .filter((entry) => entry.date.getTime() >= weekStart && entry.date.getTime() < weekEnd)
        .reduce((sum, entry) => sum + entry.amount, 0);
      return { label: `Week ${index + 1}`, revenue };
    });

    const monthly = (overview?.salesTrend ?? []).map((row) => ({
      label: shortMonth(row.month),
      revenue: row.sales,
    }));

    const yearMap = new Map<number, number>();
    for (const entry of datedSales) {
      const year = entry.date.getFullYear();
      yearMap.set(year, (yearMap.get(year) ?? 0) + entry.amount);
    }
    const yearly = [...yearMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([year, revenue]) => ({ label: String(year), revenue }));

    return { Daily: daily, Weekly: weekly, Monthly: monthly, Yearly: yearly };
  }, [sales, overview]);

  const chartData = apiMode ? apiChartData : demoChartData;

  const demoCategorySales = [
    { name: "Tablets", amount: 38, color: "var(--brand-blue)" },
    { name: "Capsules", amount: 24, color: "var(--cyan-bright)" },
    { name: "Syrups", amount: 18, color: "var(--success)" },
    { name: "Injections", amount: 12, color: "var(--warning)" },
    { name: "Other", amount: 8, color: "oklch(0.62 0.16 285)" },
  ];

  const categorySales = useMemo(() => {
    if (!apiMode) return demoCategorySales;
    const rows = overview?.salesByCategory ?? [];
    const total = rows.reduce((sum, row) => sum + row.revenue, 0);
    const palette = [
      "var(--brand-blue)",
      "var(--cyan-bright)",
      "var(--success)",
      "var(--warning)",
      "oklch(0.62 0.16 285)",
      "#f43f5e",
      "#14b8a6",
      "#f59e0b",
    ];
    return rows.map((row, index) => ({
      name: row.name,
      amount: total > 0 ? Math.round((row.revenue / total) * 1000) / 10 : 0,
      color: palette[index % palette.length] ?? "var(--brand-blue)",
    }));
  }, [apiMode, overview, demoCategorySales]);

  const demoMetrics: DashboardMetricItem[] = [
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
      value: `${medicines.length + 1238}`,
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
      value: `0${purchaseOrders.filter((p) => p.status === "Ordered" || p.status === "Partially Received").length + 4}`,
      detail: "3 expected this week",
      icon: ClipboardList,
      tone: "orange",
      sparkline: [11, 10, 12, 9, 8, 8, 7],
    },
  ];

  const metrics = useMemo<DashboardMetricItem[]>(() => {
    if (!apiMode || !overview) return demoMetrics;
    const currency = overview.currency;
    const salesSpark = overview.salesTrend.map((row) => row.sales);
    const profitSpark = overview.salesTrend.map((row) => row.profit);
    const safeSpark = salesSpark.length > 1 ? salesSpark : [0, 0];
    const safeProfitSpark = profitSpark.length > 1 ? profitSpark : [0, 0];
    const inventoryValue = overview.inventory.costValue;
    return [
      {
        label: "Today's Sales",
        value: formatMoney(overview.today.netSales, currency),
        detail: `${overview.today.saleCount} tickets today`,
        icon: WalletCards,
        tone: "blue",
        sparkline: safeSpark,
      },
      {
        label: "Monthly Revenue",
        value: formatMoney(overview.month.netSales, currency),
        detail: `${overview.month.saleCount} tickets this month`,
        icon: CreditCard,
        tone: "cyan",
        sparkline: safeSpark,
      },
      {
        label: "Estimated Gross Profit",
        value: formatMoney(overview.month.grossProfit, currency),
        detail: `COGS ${formatMoney(overview.month.cogs, currency)}`,
        icon: Activity,
        tone: "green",
        sparkline: safeProfitSpark,
      },
      {
        label: "Total Medicines",
        value: String(overview.counts.totalMedicines),
        detail: `${overview.counts.expiring} nearing expiry`,
        icon: Pill,
        tone: "mint",
        sparkline: [overview.counts.totalMedicines, overview.counts.totalMedicines],
      },
      {
        label: "Inventory Valuation",
        value: formatMoney(inventoryValue, currency),
        detail: `${overview.inventory.batchCount} active batches`,
        icon: Package,
        tone: "blue",
        sparkline: [inventoryValue * 0.98, inventoryValue],
      },
      {
        label: "Pending Purchase Orders",
        value: String(overview.counts.pendingPurchaseOrders),
        detail: `${overview.counts.lowStock} low-stock items`,
        icon: ClipboardList,
        tone: "orange",
        sparkline: [overview.counts.pendingPurchaseOrders, overview.counts.pendingPurchaseOrders],
      },
    ];
  }, [apiMode, overview, demoMetrics]);

  const quickActions = [
    { id: "pos", label: "New Sale", subtitle: "POS Terminal", icon: ShoppingCart, tone: "blue" },
    {
      id: "inventory",
      label: "Add Medicine",
      subtitle: "New SKU Catalog",
      icon: Pill,
      tone: "cyan",
    },
    {
      id: "stock-entry",
      label: "Manual Stock Entry",
      subtitle: "Batch Inward / Adj.",
      icon: PackagePlus,
      tone: "mint",
    },
    {
      id: "purchase-orders",
      label: "Create Purchase Order",
      subtitle: "Supplier Reorder",
      icon: ClipboardList,
      tone: "indigo",
    },
    {
      id: "ai-invoice",
      label: "Upload Supplier Invoice",
      subtitle: "Digitize Inward",
      icon: FileText,
      tone: "sky",
    },
    {
      id: "alerts",
      label: "View Alerts",
      subtitle: apiMode
        ? `${overview?.counts.openAlerts ?? 0} Items Need Review`
        : "3 Items Need Review",
      icon: AlertTriangle,
      tone: "orange",
    },
  ];

  const handleRefresh = () => {
    if (apiMode) {
      setRefreshing(true);
      void loadOverview().finally(() => {
        setRefreshing(false);
        toast.success("Dashboard metrics refreshed.");
      });
      return;
    }
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
      toast.success("Dashboard metrics refreshed.");
    }, 500);
  };

  const expiringBatches = useMemo(() => {
    const rows = medicines.flatMap((medicine) =>
      medicine.batches
        .filter(
          (batch) => batch.availableQty > 0 && batch.daysToExpiry > 0 && batch.daysToExpiry <= 30,
        )
        .map((batch) => ({ ...batch, medicineName: medicine.name })),
    );
    return rows.sort((a, b) => a.daysToExpiry - b.daysToExpiry).slice(0, 3);
  }, [medicines]);

  const expiredBatches = useMemo(() => {
    const rows = medicines.flatMap((medicine) =>
      medicine.batches
        .filter(
          (batch) =>
            batch.availableQty > 0 && (batch.status === "Expired" || batch.daysToExpiry <= 0),
        )
        .map((batch) => ({ ...batch, medicineName: medicine.name })),
    );
    return rows.sort((a, b) => a.daysToExpiry - b.daysToExpiry).slice(0, 3);
  }, [medicines]);

  const topSelling = useMemo(() => {
    if (!apiMode) {
      return medicines.slice(0, 5).map((medicine) => ({
        medicine: medicine.name,
        quantity: 120,
        revenue: medicine.mrp * 120,
        dosage: medicine.dosage,
        category: medicine.category,
        manufacturer: medicine.manufacturer,
      }));
    }
    return (overview?.topMedicines ?? []).map((row) => {
      const match = medicines.find((medicine) => medicine.name === row.medicine);
      return {
        medicine: row.medicine,
        quantity: row.quantity,
        revenue: row.revenue,
        dosage: match?.dosage ?? "",
        category: match?.category ?? "",
        manufacturer: match?.manufacturer ?? "",
      };
    });
  }, [apiMode, medicines, overview]);

  const recentMovements = useMemo(() => {
    if (!apiMode) {
      return [
        {
          id: "demo-1",
          medicineName: "Panadol Extra 500mg",
          batchNumber: "MF24190",
          type: "PURCHASE_RECEIPT",
          quantityChange: 200,
          createdAt: "",
          referenceLabel: "Inward PO-0181",
          actor: "Dr. Pharmacist",
        },
        {
          id: "demo-2",
          medicineName: "Augmentin 625mg",
          batchNumber: "MF24177",
          type: "SALE",
          quantityChange: -2,
          createdAt: "",
          referenceLabel: "Sale INV-10482",
          actor: "S. Khan",
        },
        {
          id: "demo-3",
          medicineName: "Metformin 500mg",
          batchNumber: "MF22817",
          type: "EXPIRY_ADJUSTMENT",
          quantityChange: -23,
          createdAt: "",
          referenceLabel: "Expired Quarantine",
          actor: "Dr. Pharmacist",
        },
      ];
    }
    return (overview?.recentMovements ?? []).map((movement) => ({
      id: movement.id,
      medicineName: movement.medicineName,
      batchNumber: movement.batchNumber ?? "",
      type: movement.type,
      quantityChange: movement.quantityChange,
      createdAt: movement.createdAt,
      referenceLabel: movement.referenceType
        ? `${movement.referenceType}${movement.referenceId ? ` ${movement.referenceId}` : ""}`
        : movement.type.replaceAll("_", " "),
      actor: "",
    }));
  }, [apiMode, overview]);

  const currency = overview?.currency ?? "PKR";

  return (
    <div className="space-y-6">
      {(loadingOverview || overviewError) && (
        <div className="space-y-2">
          {loadingOverview && (
            <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-deep-blue">
              <Activity className="size-3.5 animate-spin" />
              Loading live dashboard metrics…
            </div>
          )}
          {overviewError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
              <span className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                {overviewError}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void loadOverview()}
                className="h-7 rounded-lg border-rose-200 bg-white text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                Retry
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 1. Welcome Banner */}
      <section className="dashboard-welcome relative overflow-hidden rounded-2xl border border-brand-blue/15 bg-gradient-to-r from-sky-50/70 via-white to-sky-50/40 p-5 shadow-xs sm:p-6">
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Good Morning,{" "}
              <span className="bg-gradient-to-r from-deep-blue to-brand-blue bg-clip-text text-transparent">
                {userName ?? "Dr. Pharmacist"}
              </span>
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5 text-brand-blue" />
                <span>{currentDate}</span>
              </span>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-3.5 text-brand-blue" />
                <span>Central Pharmacy · Lahore</span>
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="h-9.5 gap-2 rounded-xl border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                >
                  <CalendarDays className="size-3.5 text-brand-blue" />
                  <span>{dateRange}</span>
                  <ChevronDown className="size-3.5 text-slate-400" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl shadow-card">
                {["Today", "Last 7 days", "This month", "Custom dates"].map((range) => (
                  <DropdownMenuItem
                    key={range}
                    onSelect={() => setDateRange(range)}
                    className="text-xs"
                  >
                    {dateRange === range && <Check className="mr-1.5 size-3.5 text-brand-blue" />}
                    {range}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant="outline"
              size="icon"
              onClick={handleRefresh}
              className="size-9.5 rounded-xl border-slate-200/90 bg-white shadow-2xs hover:bg-slate-50"
              title="Refresh metrics"
            >
              <Activity
                className={cn(
                  "size-4 text-brand-blue transition-transform",
                  refreshing && "animate-spin",
                )}
              />
            </Button>
          </div>
        </div>
      </section>

      {/* 2. Refined KPI Cards */}
      <section
        aria-label="Pharmacy performance metrics"
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3"
      >
        {metrics.map((metric) => (
          <MetricCard key={metric.label} metric={metric} />
        ))}
      </section>

      {/* 3. Quick Actions */}
      <section aria-labelledby="quick-actions-heading" className="space-y-3">
        <h2 id="quick-actions-heading" className="text-sm font-bold text-foreground">
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
          {quickActions.map((item) => (
            <QuickActionButton key={item.id} item={item} onSelect={() => onNavigateView(item.id)} />
          ))}
        </div>
      </section>

      {/* 4. Sales Analytics (Area Chart & Donut Chart) */}
      <section
        aria-label="Sales analytics overview"
        className="grid min-w-0 gap-5 2xl:grid-cols-[minmax(0,1.75fr)_minmax(320px,0.95fr)]"
      >
        {/* Sales Overview Area Chart */}
        <Surface>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-4 sm:px-6">
            <h2 className="text-[15px] font-bold text-foreground">Sales Overview</h2>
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
                    chartRange === range
                      ? "bg-card font-semibold text-brand-blue shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {range}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 px-5 pt-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <span className="size-2.5 rounded-full bg-brand-blue" />
                <span>Total Period:</span>
                <span className="font-bold text-deep-blue">
                  {formatMoney(
                    chartData[chartRange][chartData[chartRange].length - 1]?.revenue ?? 0,
                    currency,
                  )}
                </span>
              </div>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-mint-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                <ArrowUpRight className="size-3" />
                {apiMode ? "Live ledger" : "12.5% vs prev"}
              </span>
            </div>
            <div className="hidden text-xs text-muted-foreground sm:block">
              Avg. per ticket:{" "}
              <strong className="font-semibold text-foreground">
                {formatMoney(apiMode ? (overview?.month.averageSale ?? 0) : 2840, currency)}
              </strong>
            </div>
          </div>

          <div className="h-[270px] w-full px-2 pb-4 pt-2 sm:h-[300px] sm:px-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData[chartRange]}
                margin={{ top: 12, right: 18, left: 6, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="salesDualGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--brand-blue)" stopOpacity={0.28} />
                    <stop offset="50%" stopColor="var(--cyan-bright)" stopOpacity={0.12} />
                    <stop offset="100%" stopColor="var(--brand-blue)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border)"
                  strokeDasharray="3 5"
                  opacity={0.6}
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  dy={9}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                  tickFormatter={formatCompactCurrency}
                  width={68}
                />
                <Tooltip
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
                  activeDot={{
                    r: 5,
                    strokeWidth: 2,
                    stroke: "var(--card)",
                    fill: "var(--cyan-bright)",
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Surface>

        {/* Sales by Category Donut Chart */}
        <Surface>
          <div className="border-b border-border/60 px-5 py-4 sm:px-6">
            <h2 className="text-[15px] font-bold text-foreground">Sales by Category</h2>
          </div>
          <div className="grid grid-cols-[minmax(140px,0.9fr)_minmax(120px,1fr)] items-center gap-2 px-3 pb-5 pt-3 sm:px-5">
            <div className="relative h-[220px] min-w-0">
              {categorySales.length === 0 ? (
                <div className="flex h-full items-center justify-center px-4 text-center text-[11px] text-muted-foreground">
                  No category sales recorded in the current period.
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categorySales}
                        dataKey="amount"
                        nameKey="name"
                        innerRadius="64%"
                        outerRadius="88%"
                        paddingAngle={4}
                        stroke="none"
                      >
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
                    <span className="text-[24px] font-bold tracking-tight text-foreground">
                      100%
                    </span>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      Category Mix
                    </span>
                  </div>
                </>
              )}
            </div>
            <div className="space-y-2.5 pr-2">
              {categorySales.map((category) => (
                <div
                  key={category.name}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    <span className="truncate font-medium text-foreground">{category.name}</span>
                  </span>
                  <span className="font-bold text-foreground">{category.amount}%</span>
                </div>
              ))}
            </div>
          </div>
        </Surface>
      </section>

      {/* 5. Inventory & Expiry Health Vigilance */}
      <section
        aria-label="Inventory health vigilance"
        className="grid min-w-0 gap-5 xl:grid-cols-3"
      >
        {/* Low Stock */}
        <Surface>
          <SectionHeading
            title="Low Stock Medicines"
            action={
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1 rounded-lg px-2 text-xs font-semibold text-brand-blue hover:bg-sky-soft"
                onClick={() => onNavigateView("purchase-orders")}
              >
                <span>Create PO</span>
                <ArrowRight className="size-3.5" />
              </Button>
            }
          />
          <div className="divide-y divide-border/70 px-5">
            {medicines
              .filter((m) => m.totalStock <= m.minThreshold)
              .map((item) => {
                const stockLevel = Math.round((item.totalStock / item.minThreshold) * 100);
                return (
                  <div key={item.name} className="py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-foreground">{item.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{item.category}</p>
                      </div>
                      <Badge
                        variant="outline"
                        className="shrink-0 border-warning/30 bg-warning/10 px-2 text-[10px] font-semibold text-warning"
                      >
                        Low stock
                      </Badge>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-3 text-[11px]">
                      <span className="text-muted-foreground">
                        On hand:{" "}
                        <strong className="font-bold text-foreground">{item.totalStock}</strong> /{" "}
                        {item.minThreshold} min
                      </span>
                      <span className="font-semibold text-warning">{stockLevel}%</span>
                    </div>
                    <Progress value={stockLevel} className="mt-1.5 h-1.5 bg-warning/15" />
                  </div>
                );
              })}
          </div>
        </Surface>

        {/* Expiring Soon */}
        <Surface>
          <SectionHeading title="Expiring Soon" />
          <div className="divide-y divide-border/70 px-5">
            {expiringBatches.length === 0 && (
              <p className="py-6 text-center text-[11px] text-muted-foreground">
                No batches expiring within the next 30 days.
              </p>
            )}
            {expiringBatches.map((batch) => (
              <div key={`${batch.medicineName}-${batch.batchNumber}`} className="py-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-foreground">
                      {batch.medicineName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Batch {batch.batchNumber} · {batch.availableQty} units
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0 gap-1 px-2 text-[10px] font-semibold",
                      batch.daysToExpiry <= 7
                        ? "border-danger/25 bg-danger/10 text-danger"
                        : "border-warning/25 bg-warning/10 text-warning",
                    )}
                  >
                    <Clock className="size-3" />
                    {batch.daysToExpiry} days
                  </Badge>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Expiry date: {batch.expiryDate}
                </p>
              </div>
            ))}
          </div>
        </Surface>

        {/* Expired Stock */}
        <Surface>
          <SectionHeading title="Expired Stock" />
          <div className="divide-y divide-border/70 px-5">
            {expiredBatches.length === 0 && (
              <p className="py-6 text-center text-[11px] text-muted-foreground">
                No expired stock on hand.
              </p>
            )}
            {expiredBatches.map((batch) => (
              <div key={`${batch.medicineName}-${batch.batchNumber}`} className="py-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-foreground">
                      {batch.medicineName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Batch {batch.batchNumber} · {batch.availableQty} units
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="shrink-0 border-danger/30 bg-danger/10 px-2 text-[10px] font-bold text-danger"
                  >
                    Expired
                  </Badge>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Expired on: <span className="font-semibold text-danger">{batch.expiryDate}</span>
                </p>
              </div>
            ))}
          </div>
        </Surface>
      </section>

      {/* 6. Operations & Procurement */}
      <section
        aria-label="Operations and procurement"
        className="grid min-w-0 gap-5 lg:grid-cols-2"
      >
        {/* Top-Selling Medicines */}
        <Surface>
          <SectionHeading title="Top-Selling Medicines" />
          <div className="divide-y divide-border/70 px-5">
            {topSelling.length === 0 && (
              <p className="py-6 text-center text-[11px] text-muted-foreground">
                No sales recorded in the current period.
              </p>
            )}
            {topSelling.map((med, idx) => (
              <div key={med.medicine} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sky-soft text-xs font-bold text-brand-blue">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-foreground">
                      {med.medicine}{" "}
                      {med.dosage && (
                        <span className="font-normal text-muted-foreground">({med.dosage})</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {[med.category, med.manufacturer].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-bold text-foreground">
                    {formatMoney(med.revenue, currency)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {med.quantity.toLocaleString()} units dispensed
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Surface>

        {/* Purchase Order Overview */}
        <Surface>
          <SectionHeading
            title="Purchase Orders"
            action={
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1 rounded-lg px-2 text-xs font-semibold text-brand-blue hover:bg-sky-soft"
                onClick={() => onNavigateView("purchase-orders")}
              >
                <span>View all</span>
                <ArrowRight className="size-3.5" />
              </Button>
            }
          />
          <div className="divide-y divide-border/70 px-5">
            {purchaseOrders.map((order) => (
              <div key={order.poNumber} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-brand-blue">#{order.poNumber}</span>
                      <span className="text-[11px] text-muted-foreground">
                        · {order.items.length} items
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                      {order.supplierName}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold border-brand-blue/30 bg-sky-soft text-deep-blue"
                  >
                    {order.status}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                  <span>
                    Ordered:{" "}
                    <strong className="font-medium text-foreground">{order.orderDate}</strong>
                  </span>
                  <span>
                    Expected:{" "}
                    <strong className="font-medium text-foreground">
                      {order.expectedDelivery}
                    </strong>
                  </span>
                  <span>
                    Total:{" "}
                    <strong className="font-bold text-slate-900">
                      Rs. {order.totalAmount.toLocaleString()}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Surface>
      </section>

      {/* 7. Transactions & Stock Audit */}
      <section
        aria-label="Transactions and stock audit"
        className="grid min-w-0 gap-5 2xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1.15fr)]"
      >
        {/* Recent Sales Table */}
        <Surface className="overflow-hidden">
          <SectionHeading
            title="Recent Sales"
            action={
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1 rounded-lg px-2 text-xs font-semibold text-brand-blue hover:bg-sky-soft"
                onClick={() => onNavigateView("sales")}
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
                {sales.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-8 text-center text-[11px] text-muted-foreground"
                    >
                      No sales recorded yet.
                    </td>
                  </tr>
                )}
                {sales.slice(0, 5).map((sale) => (
                  <tr
                    key={sale.invoiceNumber}
                    className="text-xs transition-colors hover:bg-sky-soft/40"
                  >
                    <td className="whitespace-nowrap px-5 py-3">
                      <Button
                        variant="link"
                        className="h-auto p-0 text-xs font-bold text-brand-blue hover:underline"
                        onClick={() => setSelectedInvoice(sale)}
                      >
                        {sale.invoiceNumber}
                      </Button>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sky-soft text-[10px] font-bold text-deep-blue">
                          {sale.customerName.substring(0, 2).toUpperCase()}
                        </span>
                        <span className="whitespace-nowrap font-medium text-foreground">
                          {sale.customerName}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className="block font-medium text-foreground">{sale.cashierName}</span>
                      <span className="block text-[10px] text-muted-foreground">
                        {apiMode
                          ? new Date(sale.timestamp).toLocaleString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : sale.timestamp}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-bold text-foreground">
                      {formatMoney(sale.netTotal, currency)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                          sale.status === "Paid"
                            ? "border-success/30 bg-mint-soft text-success"
                            : sale.status === "Refunded"
                              ? "border-danger/30 bg-danger/10 text-danger"
                              : "border-warning/30 bg-warning/10 text-warning",
                        )}
                      >
                        {sale.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Surface>

        {/* Recent Stock Movements */}
        <Surface>
          <SectionHeading title="Recent Stock Movements" />
          <div className="divide-y divide-border/70 px-5">
            {recentMovements.length === 0 && (
              <p className="py-6 text-center text-[11px] text-muted-foreground">
                No stock movements recorded yet.
              </p>
            )}
            {recentMovements.map((movement) => {
              const increase = movement.quantityChange >= 0;
              return (
                <div key={movement.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={cn(
                          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
                          increase ? "bg-mint-soft text-success" : "bg-sky-soft text-brand-blue",
                        )}
                      >
                        {increase ? (
                          <ArrowDownRight className="size-3.5" />
                        ) : (
                          <ArrowUpRight className="size-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-foreground">
                          {movement.medicineName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {movement.batchNumber ? `Batch ${movement.batchNumber} · ` : ""}
                          {movement.referenceLabel}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold",
                        increase ? "bg-mint-soft text-success" : "bg-sky-soft text-brand-blue",
                      )}
                    >
                      {increase ? "+" : ""}
                      {movement.quantityChange} units
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground pl-9.5">
                    <span>
                      {movement.createdAt
                        ? new Date(movement.createdAt).toLocaleString("en-GB", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Just now"}
                    </span>
                    <span>{movement.actor || movement.type.replaceAll("_", " ")}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Surface>
      </section>

      {/* Invoice Details Dialog */}
      <Dialog
        open={selectedInvoice !== null}
        onOpenChange={(open) => !open && setSelectedInvoice(null)}
      >
        <DialogContent className="sm:max-w-[420px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
              <span>Invoice #{selectedInvoice?.invoiceNumber}</span>
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] font-bold",
                  selectedInvoice?.status === "Paid"
                    ? "border-success/30 bg-mint-soft text-success"
                    : selectedInvoice?.status === "Refunded"
                      ? "border-danger/30 bg-danger/10 text-danger"
                      : "border-warning/30 bg-warning/10 text-warning",
                )}
              >
                {selectedInvoice?.status}
              </Badge>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Transaction recorded at Central Pharmacy POS.
            </DialogDescription>
          </DialogHeader>
          {selectedInvoice && (
            <div className="space-y-3 py-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Customer</span>
                <span className="font-bold text-slate-900">{selectedInvoice.customerName}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Cashier On Duty</span>
                <span className="font-bold text-slate-900">{selectedInvoice.cashierName}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Timestamp</span>
                <span className="font-bold text-slate-900">{selectedInvoice.timestamp}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Payment Mode</span>
                <span className="font-bold text-slate-900">{selectedInvoice.paymentMethod}</span>
              </div>
              <div className="flex items-center justify-between border-t border-border/80 pt-3 text-sm font-bold">
                <span>Grand Total</span>
                <span className="text-brand-blue font-extrabold">
                  {formatMoney(selectedInvoice.netTotal, currency)}
                </span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              className="rounded-xl text-xs font-bold"
              onClick={() => setSelectedInvoice(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// -----------------------------------------------------------------
// Helpers & Visual Atoms
// -----------------------------------------------------------------

interface DashboardMetricItem {
  label: string;
  value: string;
  detail: string;
  change?: string;
  direction?: string;
  icon: LucideIcon;
  tone: string;
  sparkline: number[];
}

function MetricCard({ metric }: { metric: DashboardMetricItem }) {
  const MetricIcon = metric.icon;

  const toneClasses: Record<string, { container: string; icon: string }> = {
    blue: { container: "border-brand-blue/20 bg-sky-soft/90", icon: "text-brand-blue" },
    cyan: { container: "border-cyan-bright/30 bg-cyan-bright/15", icon: "text-deep-blue" },
    green: { container: "border-success/25 bg-mint-soft/90", icon: "text-success" },
    mint: { container: "border-success/25 bg-mint-soft/90", icon: "text-success" },
    orange: { container: "border-warning/30 bg-warning/15", icon: "text-warning" },
  };

  const style = toneClasses[metric.tone] ??
    toneClasses["blue"] ?? {
      container: "",
      icon: "",
    };

  return (
    <article className="group min-w-0 rounded-2xl border border-border/80 bg-card p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-blue/30 hover:shadow-card-hover flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-muted-foreground">{metric.label}</p>
          <p className="mt-2 text-[22px] sm:text-[24px] font-bold tracking-tight text-foreground">
            {metric.value}
          </p>
        </div>
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl border shadow-2xs transition-transform duration-200 group-hover:scale-105",
            style.container,
            style.icon,
          )}
        >
          <MetricIcon className="size-[18px]" />
        </span>
      </div>

      <div className="mt-3.5 flex items-center justify-between border-t border-border/50 pt-2.5 text-[11px]">
        <div className="flex items-center gap-1.5 truncate">
          {metric.change && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-mint-soft px-2 py-0.5 font-bold text-success border border-success/15">
              {metric.direction === "down" ? (
                <ArrowDownRight className="size-3" />
              ) : (
                <ArrowUpRight className="size-3" />
              )}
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

  const points = data.map((val: number, idx: number) => {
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
        <path
          d={pathD}
          fill="none"
          stroke={stroke}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

interface QuickActionItem {
  id: string;
  label: string;
  subtitle: string;
  icon: LucideIcon;
  tone: string;
}

function QuickActionButton({ item, onSelect }: { item: QuickActionItem; onSelect: () => void }) {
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
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl border shadow-2xs transition-transform duration-200 group-hover:scale-105",
          toneBg[item.tone],
        )}
      >
        <ActionIcon className="size-[18px]" />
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

function Surface({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-2xl border border-border/80 bg-card p-0 shadow-card transition-all duration-200 hover:shadow-card-hover",
        className,
      )}
    >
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
  subtitle?: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[56px] items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5 sm:px-6">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-bold text-foreground">{title}</h2>
          {badge}
        </div>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function formatCompactCurrency(value: number) {
  if (value >= 1_000_000) return `Rs. ${(value / 1_000_000).toFixed(1)}m`;
  if (value >= 1_000) return `Rs. ${(value / 1_000).toFixed(0)}k`;
  return `Rs. ${value}`;
}
