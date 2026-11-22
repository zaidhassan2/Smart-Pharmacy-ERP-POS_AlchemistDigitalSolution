import {
  Pill,
  ClipboardList,
  ScanLine,
  ShoppingCart,
  Clock3,
  TrendingUp,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingProductOverviewProps {
  onOpenApp: (view?: string) => void;
}

export function LandingProductOverview({ onOpenApp }: LandingProductOverviewProps) {
  const modules = [
    {
      id: "inventory",
      title: "Medicine Inventory",
      category: "Catalog & Stock",
      description:
        "Manage 1,000+ pharmaceutical SKUs with generic formulas, manufacturers, barcodes, and automated reorder triggers.",
      icon: Pill,
      color: "from-blue-500 to-indigo-600",
      accent: "bg-blue-50 text-brand-blue border-blue-200",
      badge: "Real-time stock",
    },
    {
      id: "purchase-orders",
      title: "Smart Procurement",
      category: "Supply Chain",
      description:
        "Track supplier purchase orders from creation to partial receipt with itemized line matching and status timelines.",
      icon: ClipboardList,
      color: "from-sky-500 to-blue-600",
      accent: "bg-sky-50 text-sky-700 border-sky-200",
      badge: "PO Lifecycle",
    },
    {
      id: "ai-invoice",
      title: "AI Invoice Scanning",
      category: "Automation",
      description:
        "Simulated OCR and intelligent data extraction matching supplier invoices to purchase orders with single-click stock entry.",
      icon: ScanLine,
      color: "from-cyan-400 to-teal-500",
      accent: "bg-cyan-50 text-teal-700 border-cyan-200",
      badge: "Zero Manual Entry",
    },
    {
      id: "pos",
      title: "Pharmacy POS Counter",
      category: "Billing Terminal",
      description:
        "High-speed counter billing with FEFO batch assignment, barcode scanning, discounts, and instant thermal receipt printing.",
      icon: ShoppingCart,
      color: "from-emerald-500 to-teal-600",
      accent: "bg-emerald-50 text-emerald-700 border-emerald-200",
      badge: "FEFO Enforced",
    },
    {
      id: "expiry",
      title: "Batch & Expiry Vigilance",
      category: "Compliance",
      description:
        "Multi-batch tracking with automatic quarantine of expired stock, 7 to 90-day expiry countdowns, and value-at-risk analysis.",
      icon: Clock3,
      color: "from-amber-500 to-orange-600",
      accent: "bg-amber-50 text-amber-700 border-amber-200",
      badge: "Audit Compliant",
    },
    {
      id: "reports",
      title: "Financial Analytics & P&L",
      category: "Insights",
      description:
        "Granular sales breakdowns, COGS, gross margins, inventory valuation, and cashier-level performance tracking.",
      icon: TrendingUp,
      color: "from-purple-500 to-indigo-600",
      accent: "bg-purple-50 text-purple-700 border-purple-200",
      badge: "PKR Reporting",
    },
  ];

  return (
    <section id="modules" className="py-20 bg-slate-50/70 border-y border-slate-200/70">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="rounded-full bg-brand-blue/10 px-3 py-1 text-xs font-bold text-brand-blue uppercase tracking-wider">
            All-In-One Pharmacy Architecture
          </span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Engineered Specifically for Modern Pharmacies
          </h2>
          <p className="mt-3 text-base text-slate-600 sm:text-lg">
            Every module is tailored to clinical operations, stringent regulatory tracking, supplier
            logistics, and fast customer dispensing.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-blue/30 hover:shadow-card"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex size-11 items-center justify-center rounded-xl bg-gradient-to-tr ${item.color} text-white shadow-sm`}
                    >
                      <Icon className="size-5" />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${item.accent}`}
                    >
                      {item.badge}
                    </span>
                  </div>

                  <span className="mt-4 block text-[11px] font-bold text-brand-blue uppercase tracking-wider">
                    {item.category}
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-slate-900 group-hover:text-brand-blue transition-colors">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.description}</p>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onOpenApp(item.id)}
                    className="w-full justify-between rounded-xl px-2 text-xs font-bold text-brand-blue hover:bg-sky-soft"
                  >
                    <span>Open Module Interface</span>
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
