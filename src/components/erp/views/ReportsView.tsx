import { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, Layers, AlertTriangle, RefreshCw } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  errorMessage,
  isApiMode,
  reportApi,
  type ApiReportInventory,
  type ApiReportPnl,
  type ApiReportPurchases,
  type ApiReportSales,
} from "@/lib/api-endpoints";

type ReportTab = "sales" | "purchases" | "pnl" | "inventory";

interface ReportsViewProps {
  initialTab?: ReportTab;
}

const CATEGORY_COLORS = [
  "var(--brand-blue)",
  "var(--cyan-bright)",
  "var(--success)",
  "var(--warning)",
  "#8b5cf6",
  "#f43f5e",
  "#14b8a6",
  "#f59e0b",
  "#6366f1",
  "#64748b",
];

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function defaultRange() {
  const to = new Date();
  const from = new Date(to.getTime() - 29 * 24 * 60 * 60 * 1000);
  return { from: isoDate(from), to: isoDate(to) };
}

function money(value: number | null | undefined, currency = "PKR"): string {
  if (value === null || value === undefined) return "—";
  return `${currency} ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function compact(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(0)}k`;
  return String(value);
}

export function ReportsView({ initialTab = "sales" }: ReportsViewProps) {
  const apiMode = isApiMode();
  const [tab, setTab] = useState<ReportTab>(initialTab);
  const [range, setRange] = useState(defaultRange);

  const [salesReport, setSalesReport] = useState<ApiReportSales | null>(null);
  const [purchasesReport, setPurchasesReport] = useState<ApiReportPurchases | null>(null);
  const [pnlReport, setPnlReport] = useState<ApiReportPnl | null>(null);
  const [inventoryReport, setInventoryReport] = useState<ApiReportInventory | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const load = useCallback(
    async (target: ReportTab, query: { from: string; to: string }) => {
      if (!apiMode) return;
      setLoading(true);
      setError(null);
      try {
        if (target === "sales") setSalesReport(await reportApi.sales(query));
        if (target === "purchases") setPurchasesReport(await reportApi.purchases(query));
        if (target === "pnl") setPnlReport(await reportApi.pnl(query));
        if (target === "inventory") setInventoryReport(await reportApi.inventory());
      } catch (loadError) {
        setError(errorMessage(loadError));
      } finally {
        setLoading(false);
      }
    },
    [apiMode],
  );

  useEffect(() => {
    void load(tab, range);
  }, [tab, range, load]);

  // Demo-only trend/mix data.
  const demoSalesMonthly = [
    { month: "Jun", sales: 920000, cogs: 644000, profit: 276000 },
    { month: "Jul", sales: 1040000, cogs: 728000, profit: 312000 },
    { month: "Aug", sales: 980000, cogs: 686000, profit: 294000 },
    { month: "Sep", sales: 1110000, cogs: 777000, profit: 333000 },
    { month: "Oct", sales: 1150000, cogs: 805000, profit: 345000 },
    { month: "Nov", sales: 1245800, cogs: 872060, profit: 373740 },
  ];

  const demoSales = {
    grossSales: 1245800,
    netSales: 1225560,
    discounts: 18400,
    refunds: 1840,
    tax: 0,
    cogs: 872060,
    grossProfit: 353500,
    saleCount: 438,
    averageSale: 2840,
  };

  const salesMonthly = apiMode
    ? (salesReport?.trend ?? []).map((row) => ({
        month: row.month,
        sales: row.sales,
        cogs: row.cogs,
        profit: row.profit,
      }))
    : demoSalesMonthly;

  const salesSummary = apiMode
    ? (salesReport?.summary ?? {
        saleCount: 0,
        grossSales: 0,
        discounts: 0,
        tax: 0,
        refunds: 0,
        netSales: 0,
        cogs: 0,
        grossProfit: 0,
        averageSale: 0,
      })
    : demoSales;

  const margin =
    salesSummary.netSales > 0
      ? ((salesSummary.grossProfit / salesSummary.netSales) * 100).toFixed(1)
      : "0.0";

  const categoryMix = useMemo(() => {
    if (!apiMode) {
      return [
        { name: "Tablets", value: 38, color: "var(--brand-blue)" },
        { name: "Capsules", value: 24, color: "var(--cyan-bright)" },
        { name: "Syrups", value: 18, color: "var(--success)" },
        { name: "Injections", value: 12, color: "var(--warning)" },
        { name: "Other", value: 8, color: "#8b5cf6" },
      ];
    }
    const rows = salesReport?.categories ?? [];
    const total = rows.reduce((sum, row) => sum + row.revenue, 0);
    return rows.map((row, index) => ({
      name: row.name,
      value: total > 0 ? Math.round((row.revenue / total) * 1000) / 10 : 0,
      color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
    }));
  }, [apiMode, salesReport]);

  const supplierPurchases = apiMode
    ? (purchasesReport?.suppliers ?? []).map((row) => ({
        supplier: row.supplier,
        amount: row.purchaseValue,
        orders: row.orderCount,
      }))
    : [
        { supplier: "WellSpring Distributors", amount: 480000, orders: 48 },
        { supplier: "Crescent Pharma", amount: 320000, orders: 36 },
        { supplier: "MedSupply Co.", amount: 260000, orders: 29 },
        { supplier: "NovaCare Pharma", amount: 185800, orders: 22 },
      ];

  const maxSupplierPurchase = Math.max(1, ...supplierPurchases.map((row) => row.amount));

  const currency = apiMode
    ? (salesReport?.currency ??
      purchasesReport?.currency ??
      pnlReport?.currency ??
      inventoryReport?.currency ??
      "PKR")
    : "PKR";

  const periodLabel = apiMode ? `${range.from} to ${range.to}` : "01 Nov 2026 to 22 Nov 2026";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Financial & Operations Analytics
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Comprehensive audit reports, sales margins, procurement analytics, and balance sheets in{" "}
            {currency}.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
          <Button
            size="sm"
            variant={tab === "sales" ? "secondary" : "ghost"}
            onClick={() => setTab("sales")}
            className="rounded-lg text-xs font-bold"
          >
            Sales Analytics
          </Button>
          <Button
            size="sm"
            variant={tab === "purchases" ? "secondary" : "ghost"}
            onClick={() => setTab("purchases")}
            className="rounded-lg text-xs font-bold"
          >
            Procurement Reports
          </Button>
          <Button
            size="sm"
            variant={tab === "pnl" ? "secondary" : "ghost"}
            onClick={() => setTab("pnl")}
            className="rounded-lg text-xs font-bold"
          >
            Profit &amp; Loss (P&amp;L)
          </Button>
          <Button
            size="sm"
            variant={tab === "inventory" ? "secondary" : "ghost"}
            onClick={() => setTab("inventory")}
            className="rounded-lg text-xs font-bold"
          >
            Inventory Valuation
          </Button>
        </div>
      </div>

      {apiMode && (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500">From</label>
            <Input
              type="date"
              value={range.from}
              onChange={(e) => setRange((current) => ({ ...current, from: e.target.value }))}
              className="mt-1 h-8 w-40 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500">To</label>
            <Input
              type="date"
              value={range.to}
              onChange={(e) => setRange((current) => ({ ...current, to: e.target.value }))}
              className="mt-1 h-8 w-40 rounded-lg text-xs"
            />
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => void load(tab, range)}
            className="h-8 rounded-lg text-xs font-bold"
          >
            <RefreshCw className={`size-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <span className="ml-auto flex items-center gap-1.5 text-[11px] text-slate-500">
            <Calendar className="size-3.5" /> {periodLabel}
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 1. SALES TAB */}
      {tab === "sales" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Net Revenue</span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {money(salesSummary.netSales, currency)}
              </p>
              <span className="text-[11px] text-slate-500">
                Gross {money(salesSummary.grossSales, currency)}
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Dispensed Tickets
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {salesSummary.saleCount} Tickets
              </p>
              <span className="text-[11px] text-slate-500">
                Avg ticket: {money(salesSummary.averageSale, currency)}
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Gross Sales Margin
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600">{margin}%</p>
              <span className="text-[11px] text-slate-500">
                COGS: {money(salesSummary.cogs, currency)}
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Customer Refunds
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {money(salesSummary.refunds, currency)}
              </p>
              <span className="text-[11px] text-slate-500">
                Discounts: {money(salesSummary.discounts, currency)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-5">
            <div className="col-span-12 lg:col-span-8 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
              <div className="flex items-center justify-between border-b pb-3">
                <span className="text-xs font-bold text-slate-900">
                  6-Month Revenue &amp; COGS Trend ({currency})
                </span>
                <span className="text-[11px] font-semibold text-brand-blue">
                  {apiMode ? "Live ledger" : "Fiscal 2026"}
                </span>
              </div>
              <div className="h-64 w-full pt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={salesMonthly}>
                    <defs>
                      <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--brand-blue)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="var(--brand-blue)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.5} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${compact(Number(v))}`} />
                    <Tooltip formatter={(v) => [money(Number(v), currency), ""]} />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke="var(--brand-blue)"
                      fill="url(#colorSales)"
                      strokeWidth={2.5}
                    />
                    <Area
                      type="monotone"
                      dataKey="cogs"
                      stroke="#64748b"
                      fill="none"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="col-span-12 lg:col-span-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
              <div className="border-b pb-3">
                <span className="text-xs font-bold text-slate-900">Sales by Category Mix</span>
              </div>
              <div className="h-44 w-full pt-2">
                {categoryMix.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryMix}
                        dataKey="value"
                        innerRadius="60%"
                        outerRadius="80%"
                        paddingAngle={3}
                      >
                        {categoryMix.map((c, idx) => (
                          <Cell key={idx} fill={c.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => [`${v}%`, "Share"]} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="pt-12 text-center text-xs text-slate-500">
                    No sales in this period.
                  </p>
                )}
              </div>
              <div className="space-y-1.5 pt-2 text-xs">
                {categoryMix.map((c) => (
                  <div key={c.name} className="flex justify-between items-center text-slate-600">
                    <span className="flex items-center gap-2">
                      <span className="size-2 rounded-full" style={{ backgroundColor: c.color }} />
                      <span>{c.name}</span>
                    </span>
                    <span className="font-bold text-slate-900">{c.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {apiMode && (salesReport?.medicines.length ?? 0) > 0 && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
              <h3 className="mb-3 text-xs font-bold text-slate-900">Top Selling Medicines</h3>
              <div className="space-y-2 text-xs">
                {(salesReport?.medicines ?? []).slice(0, 6).map((row) => (
                  <div key={row.medicine} className="flex items-center justify-between">
                    <span className="text-slate-700">{row.medicine}</span>
                    <span className="font-bold text-slate-900">
                      {row.quantity} units · {money(row.revenue, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. PURCHASES TAB */}
      {tab === "purchases" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Period Inward Purchases
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {money(purchasesReport?.summary.purchaseValue ?? 1245800, currency)}
              </p>
              <span className="text-[11px] text-slate-500">
                {purchasesReport?.summary.orderCount ?? 135} Purchase Orders Placed
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Outstanding Orders
              </span>
              <p className="mt-1 text-2xl font-extrabold text-amber-700">
                {purchasesReport?.outstandingOrders.length ?? 0}
              </p>
              <span className="text-[11px] text-slate-500">
                Across {supplierPurchases.length} active distributors
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Distributor Debit Notes Claimed
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {money(purchasesReport?.summary.supplierReturnValue ?? 1362, currency)}
              </p>
              <span className="text-[11px] text-slate-500">
                {purchasesReport?.summary.supplierReturnCount ?? 0} supplier returns
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
            <h3 className="text-sm font-bold text-slate-900 mb-4">
              Purchases by Authorized Distributor ({currency})
            </h3>
            {supplierPurchases.length === 0 ? (
              <p className="text-xs text-slate-500">No purchases recorded in this period.</p>
            ) : (
              <div className="space-y-3">
                {supplierPurchases.map((sp) => (
                  <div key={sp.supplier} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-900">{sp.supplier}</span>
                      <span className="font-bold text-slate-900">
                        {money(sp.amount, currency)} ({sp.orders} POs)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-brand-blue"
                        style={{ width: `${(sp.amount / maxSupplierPurchase) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {apiMode && (purchasesReport?.outstandingOrders.length ?? 0) > 0 && (
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Open Purchase Orders
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400">
                      <th className="py-2.5 pl-5">PO #</th>
                      <th className="py-2.5">Supplier</th>
                      <th className="py-2.5">Status</th>
                      <th className="py-2.5">Ordered</th>
                      <th className="py-2.5 text-right">Outstanding Lines</th>
                      <th className="py-2.5 pr-5 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {purchasesReport?.outstandingOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pl-5 font-mono font-bold text-brand-blue">
                          {order.poNumber}
                        </td>
                        <td className="py-2.5">{order.supplierName}</td>
                        <td className="py-2.5">
                          <Badge variant="outline" className="text-[10px] font-bold">
                            {order.status}
                          </Badge>
                        </td>
                        <td className="py-2.5">{order.orderDate}</td>
                        <td className="py-2.5 text-right">{order.outstandingLines}</td>
                        <td className="py-2.5 pr-5 text-right font-bold">
                          {money(order.totalAmount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. PROFIT & LOSS TAB */}
      {tab === "pnl" && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card space-y-6 max-w-4xl mx-auto">
          <div className="border-b pb-4">
            <h3 className="text-base font-bold text-slate-900">Statement of Profit and Loss</h3>
            <p className="text-xs text-slate-500">
              Period: {periodLabel} · Currency: {currency}
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between font-bold text-slate-900 pb-1 border-b">
              <span>Gross Pharmacy Sales (Counter Billing)</span>
              <span>{money(pnlReport?.revenue.grossSales ?? 1245800, currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600 pl-4">
              <span>Less: Customer Discounts Allowed</span>
              <span className="text-rose-600">
                -{money(pnlReport?.revenue.discounts ?? 18400, currency)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600 pl-4">
              <span>Less: Customer Returns &amp; Refunds</span>
              <span className="text-rose-600">
                -{money(pnlReport?.revenue.customerRefunds ?? 1840, currency)}
              </span>
            </div>
            {pnlReport && pnlReport.revenue.tax !== 0 && (
              <div className="flex justify-between text-slate-600 pl-4">
                <span>Sales Tax Collected</span>
                <span>{money(pnlReport.revenue.tax, currency)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-slate-900 bg-slate-50 p-2 rounded-lg">
              <span>Net Sales Revenue</span>
              <span>{money(pnlReport?.revenue.netSales ?? 1225560, currency)}</span>
            </div>

            <div className="flex justify-between font-bold text-slate-900 pt-3 border-b pb-1">
              <span>Cost of Goods Sold (COGS)</span>
              <span>{money(pnlReport?.costOfGoodsSold ?? 872060, currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600 pl-4">
              <span>Less: Supplier Returns (Debit Notes)</span>
              <span className="text-emerald-700">
                -{money(pnlReport?.supplierReturns.value ?? 1362, currency)}
              </span>
            </div>
            <p className="pl-4 text-[10px] italic text-slate-500">
              {pnlReport?.supplierReturns.note ??
                "Supplier returns are disclosed separately; they do not reduce COGS."}
            </p>

            <div className="flex justify-between font-extrabold text-sm text-emerald-800 bg-emerald-50 p-3 rounded-xl border border-emerald-200">
              <span>
                Gross Profit
                {pnlReport && pnlReport.revenue.netSales > 0
                  ? ` (Margin: ${((pnlReport.grossProfit / pnlReport.revenue.netSales) * 100).toFixed(1)}%)`
                  : ""}
              </span>
              <span>{money(pnlReport?.grossProfit ?? 353500, currency)}</span>
            </div>

            <div className="flex justify-between font-bold text-slate-900 pt-3 border-b pb-1">
              <span>
                Operating Expenses
                {pnlReport?.operatingExpenses.value != null &&
                pnlReport.operatingExpenses.value > 0 ? (
                  <span className="ml-1 text-[10px] font-semibold text-slate-400">
                    (see Operating Expenses report)
                  </span>
                ) : null}
              </span>
              <span>{money(pnlReport?.operatingExpenses.value ?? null, currency)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900">
              <span>Operating Profit</span>
              <span
                className={
                  pnlReport?.operatingProfit != null && pnlReport.operatingProfit < 0
                    ? "text-rose-600"
                    : "text-emerald-700"
                }
              >
                {money(pnlReport?.operatingProfit ?? null, currency)}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 italic">
              Gross profit = net sales (gross − refunds) − COGS. Operating profit = gross profit −
              recorded operating expenses. Net profit is not reported because taxes, interest and
              non-operating items are not tracked.
            </p>
            <div className="flex justify-between font-bold text-slate-900 pt-3 border-t">
              <span>Net Profit</span>
              <span>{money(pnlReport?.netProfit ?? null, currency)}</span>
            </div>
          </div>
        </div>
      )}

      {/* 4. INVENTORY VALUATION TAB */}
      {tab === "inventory" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Valuation at Cost (Purchase)
              </span>
              <p className="mt-1 text-2xl font-extrabold text-brand-blue">
                {money(inventoryReport?.summary.costValue ?? 1875000, currency)}
              </p>
              <span className="text-[11px] text-slate-500">
                {inventoryReport?.summary.batchCount ?? 0} active batches ·{" "}
                {inventoryReport?.summary.quantity ?? 0} units
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Valuation at Retail MRP
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {money(inventoryReport?.summary.retailValue ?? 2435000, currency)}
              </p>
              <span className="text-[11px] text-emerald-600 font-bold">
                Unrealized potential:{" "}
                {inventoryReport && inventoryReport.summary.costValue > 0
                  ? `+${(
                      ((inventoryReport.summary.retailValue - inventoryReport.summary.costValue) /
                        inventoryReport.summary.costValue) *
                      100
                    ).toFixed(1)}%`
                  : "—"}
              </span>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-rose-800 uppercase">
                Expired Stock at Cost
              </span>
              <p className="mt-1 text-2xl font-extrabold text-rose-700">
                {money(inventoryReport?.summary.expiredCostValue ?? 1362, currency)}
              </p>
              <span className="text-[11px] text-rose-600 font-medium">
                {inventoryReport?.summary.expiredBatchCount ?? 0} batches ·{" "}
                {inventoryReport?.summary.expiredQuantity ?? 0} units
              </span>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-amber-800 uppercase">
                Low Stock Medicines
              </span>
              <p className="mt-1 text-2xl font-extrabold text-amber-700">
                {inventoryReport?.lowStockCount ?? 0}
              </p>
              <span className="text-[11px] text-amber-700 font-medium">
                Below configured threshold
              </span>
            </div>
          </div>

          {apiMode && (inventoryReport?.rows.length ?? 0) > 0 && (
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Stock Valuation by Medicine
                </h3>
              </div>
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400">
                      <th className="py-2.5 pl-5">Medicine</th>
                      <th className="py-2.5">Category</th>
                      <th className="py-2.5 text-right">Stock</th>
                      <th className="py-2.5 text-right">Cost Value</th>
                      <th className="py-2.5 text-right">Retail Value</th>
                      <th className="py-2.5 pr-5">Earliest Expiry</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {inventoryReport?.rows.map((row) => (
                      <tr key={row.medicineId} className="hover:bg-slate-50">
                        <td className="py-2.5 pl-5 font-bold text-slate-900">
                          {row.medicine}
                          {row.lowStock && (
                            <Badge
                              variant="outline"
                              className="ml-2 border-amber-200 bg-amber-50 text-[9px] font-bold text-amber-800"
                            >
                              Low
                            </Badge>
                          )}
                        </td>
                        <td className="py-2.5">{row.category}</td>
                        <td className="py-2.5 text-right">{row.stock}</td>
                        <td className="py-2.5 text-right">{money(row.costValue, currency)}</td>
                        <td className="py-2.5 text-right">{money(row.retailValue, currency)}</td>
                        <td className="py-2.5 pr-5">{row.earliestExpiry ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {apiMode && (inventoryReport?.movements.length ?? 0) > 0 && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
              <h3 className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-900">
                <Layers className="size-4 text-brand-blue" /> Stock Movement Summary
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                {inventoryReport?.movements.map((movement) => (
                  <div
                    key={movement.type}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      {movement.type.replaceAll("_", " ")}
                    </p>
                    <p className="mt-1 font-bold text-slate-900">
                      {movement.quantityChange >= 0 ? "+" : ""}
                      {movement.quantityChange} units
                    </p>
                    <p className="text-[10px] text-slate-500">{movement.movements} movements</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!apiMode && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase">
                  Catalogued SKUs
                </span>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">1,248</p>
                <span className="text-[11px] text-slate-500">Demo dataset</span>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase">
                  Unrealized Gross Potential
                </span>
                <p className="mt-1 text-2xl font-extrabold text-emerald-700">+29.8%</p>
                <span className="text-[11px] text-slate-500">Cost vs retail MRP</span>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 shadow-2xs">
                <span className="text-[10px] font-bold text-rose-800 uppercase">
                  Quarantined Expired Stock
                </span>
                <p className="mt-1 text-2xl font-extrabold text-rose-700">Rs. 1,362</p>
                <span className="text-[11px] text-rose-600 font-medium">
                  Transferred for disposal / credit
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
