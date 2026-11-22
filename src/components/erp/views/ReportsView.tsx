import { useState } from "react";
import {
  TrendingUp,
  BarChart3,
  DollarSign,
  PieChart as PieIcon,
  ShoppingBag,
  Truck,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Layers,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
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

interface ReportsViewProps {
  initialTab?: "sales" | "purchases" | "pnl" | "inventory";
}

export function ReportsView({ initialTab = "sales" }: ReportsViewProps) {
  const [tab, setTab] = useState<"sales" | "purchases" | "pnl" | "inventory">(initialTab);

  // Mock Sales Trend Data
  const salesMonthly = [
    { month: "Jun", sales: 920000, cogs: 644000, profit: 276000 },
    { month: "Jul", sales: 1040000, cogs: 728000, profit: 312000 },
    { month: "Aug", sales: 980000, cogs: 686000, profit: 294000 },
    { month: "Sep", sales: 1110000, cogs: 777000, profit: 333000 },
    { month: "Oct", sales: 1150000, cogs: 805000, profit: 345000 },
    { month: "Nov", sales: 1245800, cogs: 872060, profit: 373740 },
  ];

  const categoryMix = [
    { name: "Tablets", value: 38, color: "var(--brand-blue)" },
    { name: "Capsules", value: 24, color: "var(--cyan-bright)" },
    { name: "Syrups", value: 18, color: "var(--success)" },
    { name: "Injections", value: 12, color: "var(--warning)" },
    { name: "Other", value: 8, color: "#8b5cf6" },
  ];

  const supplierPurchases = [
    { supplier: "WellSpring Distributors", amount: 480000, orders: 48 },
    { supplier: "Crescent Pharma", amount: 320000, orders: 36 },
    { supplier: "MedSupply Co.", amount: 260000, orders: 29 },
    { supplier: "NovaCare Pharma", amount: 185800, orders: 22 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Financial & Operations Analytics
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Comprehensive audit reports, sales margins, procurement analytics, and balance sheets in
            PKR.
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
            Profit & Loss (P&L)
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

      {/* 1. SALES TAB */}
      {tab === "sales" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Monthly Revenue
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">Rs. 1,245,800</p>
              <span className="text-[11px] font-bold text-emerald-600">+8.2% vs last month</span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Dispensed Prescriptions
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">438 Tickets</p>
              <span className="text-[11px] text-slate-500">Avg ticket: Rs. 2,840</span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Gross Sales Margin
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600">30.0%</p>
              <span className="text-[11px] text-slate-500">COGS: Rs. 872,060</span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Customer Refunds
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">Rs. 1,840</p>
              <span className="text-[11px] text-slate-500">0.14% return rate</span>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-5">
            <div className="col-span-12 lg:col-span-8 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
              <div className="flex items-center justify-between border-b pb-3">
                <span className="text-xs font-bold text-slate-900">
                  6-Month Revenue & COGS Trend (PKR)
                </span>
                <span className="text-[11px] font-semibold text-brand-blue">Fiscal 2026</span>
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
                    <YAxis
                      tick={{ fontSize: 10 }}
                      tickFormatter={(v) => `Rs. ${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip formatter={(v) => [`Rs. ${Number(v).toLocaleString()}`, ""]} />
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
        </div>
      )}

      {/* 2. PURCHASES TAB */}
      {tab === "purchases" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                YTD Inward Purchases
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">Rs. 1,245,800</p>
              <span className="text-[11px] text-slate-500">135 Purchase Orders Placed</span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Outstanding Supplier Payables
              </span>
              <p className="mt-1 text-2xl font-extrabold text-amber-700">Rs. 281,000</p>
              <span className="text-[11px] text-slate-500">Across 4 active distributors</span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Distributor Debit Notes Claimed
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">Rs. 1,362</p>
              <span className="text-[11px] text-slate-500">Expired & defective stock returns</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
            <h3 className="text-sm font-bold text-slate-900 mb-4">
              Purchases by Authorized Distributor (PKR)
            </h3>
            <div className="space-y-3">
              {supplierPurchases.map((sp) => (
                <div key={sp.supplier} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold text-slate-900">{sp.supplier}</span>
                    <span className="font-bold text-slate-900">
                      Rs. {sp.amount.toLocaleString()} ({sp.orders} POs)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-brand-blue"
                      style={{ width: `${(sp.amount / 480000) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. PROFIT & LOSS TAB */}
      {tab === "pnl" && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card space-y-6 max-w-4xl mx-auto">
          <div className="border-b pb-4">
            <h3 className="text-base font-bold text-slate-900">
              Statement of Profit and Loss
            </h3>
            <p className="text-xs text-slate-500">
              Period: 01 Nov 2026 to 22 Nov 2026 · Currency: PKR
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between font-bold text-slate-900 pb-1 border-b">
              <span>Gross Pharmacy Sales (Counter Billing)</span>
              <span>Rs. 1,245,800.00</span>
            </div>
            <div className="flex justify-between text-slate-600 pl-4">
              <span>Less: Customer Discounts Allowed</span>
              <span className="text-rose-600">-Rs. 18,400.00</span>
            </div>
            <div className="flex justify-between text-slate-600 pl-4">
              <span>Less: Customer Returns & Refunds</span>
              <span className="text-rose-600">-Rs. 1,840.00</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 bg-slate-50 p-2 rounded-lg">
              <span>Net Sales Revenue</span>
              <span>Rs. 1,225,560.00</span>
            </div>

            <div className="flex justify-between font-bold text-slate-900 pt-3 border-b pb-1">
              <span>Cost of Goods Sold (COGS)</span>
              <span>Rs. 872,060.00</span>
            </div>
            <div className="flex justify-between text-slate-600 pl-4">
              <span>Opening Stock Inward</span>
              <span>Rs. 18,75,000.00</span>
            </div>
            <div className="flex justify-between text-slate-600 pl-4">
              <span>Purchases during period</span>
              <span>Rs. 872,060.00</span>
            </div>
            <div className="flex justify-between text-slate-600 pl-4">
              <span>Less: Supplier Returns (Debit Notes)</span>
              <span className="text-emerald-700">-Rs. 1,362.00</span>
            </div>

            <div className="flex justify-between font-extrabold text-sm text-emerald-800 bg-emerald-50 p-3 rounded-xl border border-emerald-200">
              <span>Estimated Gross Profit (Margin: 28.8%)</span>
              <span>Rs. 353,500.00</span>
            </div>

            <div className="pt-2 text-[11px] text-slate-500 italic">
              *Operating expenses (rent, staff salaries, electricity) may be configured in pharmacy
              settings to compute Net Profit.
            </div>
          </div>
        </div>
      )}

      {/* 4. INVENTORY VALUATION TAB */}
      {tab === "inventory" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Valuation at Cost (Purchase)
              </span>
              <p className="mt-1 text-2xl font-extrabold text-brand-blue">Rs. 18,75,000</p>
              <span className="text-[11px] text-slate-500">Total 1,248 cataloged SKUs</span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">
                Valuation at Retail MRP
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">Rs. 24,35,000</p>
              <span className="text-[11px] text-emerald-600 font-bold">
                Unrealized gross potential: +29.8%
              </span>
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
        </div>
      )}
    </div>
  );
}
