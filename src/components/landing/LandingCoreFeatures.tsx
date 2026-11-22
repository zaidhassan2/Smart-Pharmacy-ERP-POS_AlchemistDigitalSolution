import {
  Boxes,
  Clock,
  ScanLine,
  Truck,
  ShoppingCart,
  RotateCcw,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
} from "lucide-react";

interface LandingCoreFeaturesProps {
  onOpenApp: (view?: string) => void;
}

export function LandingCoreFeatures({ onOpenApp }: LandingCoreFeaturesProps) {
  const features = [
    {
      id: "inventory",
      title: "1. Smart Medicine Inventory",
      desc: "Comprehensive pharmaceutical master catalogue with generic active formula indexing, dosage forms, manufacturer details, and dynamic reorder thresholds.",
      icon: Boxes,
      points: [
        "10 distinct dosage categories",
        "Barcode scanning & search",
        "Batch-level stock tracking",
      ],
      route: "inventory",
    },
    {
      id: "batches",
      title: "2. Batch & Expiry Management",
      desc: "Granular multi-batch tracking preventing loss from expired stock. Real-time days-to-expiry calculation with automated status transitions.",
      icon: Clock,
      points: [
        "FEFO auto-allocation",
        "Active, expiring & expired states",
        "Cold chain fridge location tags",
      ],
      route: "batches",
    },
    {
      id: "ai-invoice",
      title: "3. AI Supplier Invoice Processing",
      desc: "Eliminate manual typing. Upload distributor invoice scans (PDF/JPG) to automatically parse batch codes, trade prices, quantities, and MRPs.",
      icon: ScanLine,
      points: [
        "Simulated OCR extraction",
        "Purchase order reconciliation",
        "One-click stock inward",
      ],
      route: "ai-invoice",
    },
    {
      id: "purchase-orders",
      title: "4. Purchase Order Management",
      desc: "Declarative procurement workflow connecting suppliers, itemized requests, partial receipts, and accounts payable balances.",
      icon: Truck,
      points: [
        "Draft, ordered & received states",
        "Outstanding distributor balances",
        "Delivery date tracking",
      ],
      route: "purchase-orders",
    },
    {
      id: "pos",
      title: "5. FEFO-Based Pharmacy POS",
      desc: "Fast, specialized two-panel billing terminal designed for busy retail pharmacy counters. Never accidentally sell expired or near-expiry batches.",
      icon: ShoppingCart,
      points: ["Strict FEFO batch locking", "Thermal 80mm & A4 print", "Walk-in & patient lookup"],
      route: "pos",
    },
    {
      id: "returns",
      title: "6. Customer & Supplier Returns",
      desc: "Full return lifecycle tracking for customer invoice refunds as well as supplier distributor debit notes with verifiable audit trails.",
      icon: RotateCcw,
      points: [
        "Eligible return qty validation",
        "Printable debit notes",
        "Defective & recall handling",
      ],
      route: "customer-returns",
    },
    {
      id: "alerts",
      title: "7. Intelligent Stock Alerts",
      desc: "Proactive triaged notifications categorized into Expired (quarantine), Expiring Soon, and Low Stock with immediate 'Add to PO' triggers.",
      icon: AlertTriangle,
      points: ["Triaged severity badges", "One-click PO creation", "Custom alert lead times"],
      route: "alerts",
    },
    {
      id: "reports",
      title: "8. Financial Reports & Analytics",
      desc: "Clear financial visibility with gross margin, Net Profit, inventory valuation at cost vs retail, cashier performance, and sales trends.",
      icon: BarChart3,
      points: ["PKR currency breakdown", "Cost of Goods Sold (COGS)", "Exportable reporting"],
      route: "reports-sales",
    },
  ];

  return (
    <section id="services" className="py-20 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="rounded-full bg-cyan-bright/15 px-3 py-1 text-xs font-bold text-deep-blue uppercase tracking-wider">
            Operational Capabilities
          </span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Designed for Compliance, Speed, and Zero Stock Leakage
          </h2>
          <p className="mt-3 text-base text-slate-600 sm:text-lg">
            Eight essential pillars ensuring clinical pharmacy standards, faster counter
            transactions, and airtight audit compliance.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.id}
                onClick={() => onOpenApp(feat.route)}
                className="group cursor-pointer rounded-2xl border border-slate-200/80 bg-slate-50/50 p-6 transition-all duration-200 hover:-translate-y-1 hover:border-brand-blue/30 hover:bg-white hover:shadow-card flex flex-col justify-between"
              >
                <div>
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-sky-soft text-brand-blue group-hover:bg-brand-blue group-hover:text-white transition-colors shadow-2xs">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-slate-900 group-hover:text-brand-blue transition-colors">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{feat.desc}</p>
                </div>

                <div className="mt-5 border-t border-slate-200/60 pt-3.5">
                  <ul className="space-y-1.5">
                    {feat.points.map((pt, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600"
                      >
                        <CheckCircle2 className="size-3 text-emerald-500 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
