import { ShieldCheck, Eye, Sparkles, Truck, Clock3, Zap, BarChart3, Check } from "lucide-react";

export function LandingBenefits() {
  const benefits = [
    {
      title: "Organized Pharmacy Operations",
      description:
        "Unifies multi-rack inventory, distributor purchasing, sales counters, and batch compliance into a single structured workflow.",
      icon: ShieldCheck,
    },
    {
      title: "Better Inventory Visibility",
      description:
        "Real-time stock balances across all 10 categories with clear reorder thresholds and low-stock alerts before stockouts occur.",
      icon: Eye,
    },
    {
      title: "Reduced Manual Data Entry",
      description:
        "Simulated AI scanning extracts batch codes, quantities, and trade pricing directly from distributor invoices without typing errors.",
      icon: Sparkles,
    },
    {
      title: "Easier Procurement Tracking",
      description:
        "Follow purchase orders from initial supplier request through partial shipment deliveries, invoice verification, and stock entry.",
      icon: Truck,
    },
    {
      title: "Improved Expiry Monitoring",
      description:
        "Automatic days-to-expiry calculations, 7 to 90-day lead warnings, and quarantine protection to prevent dispensing expired stock.",
      icon: Clock3,
    },
    {
      title: "Faster Billing Workflows",
      description:
        "Two-panel retail POS with instant medicine search, automated FEFO batch assignment, and thermal receipt printing.",
      icon: Zap,
    },
    {
      title: "Clear Financial Reporting",
      description:
        "Transparent revenue ledgers, Cost of Goods Sold (COGS), gross margin calculations, and inventory valuation at purchase vs retail MRP.",
      icon: BarChart3,
    },
  ];

  return (
    <section id="benefits" className="py-20 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="rounded-full bg-brand-blue/10 px-3 py-1 text-xs font-bold text-brand-blue uppercase tracking-wider">
            Operational Advantages
          </span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Why Leading Retail and Clinical Pharmacies Choose MediFlow
          </h2>
          <p className="mt-3 text-base text-slate-600 sm:text-lg">
            Practical operational enhancements built to save pharmacist hours, prevent expired stock
            losses, and ensure regulatory compliance.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {benefits.map((b, idx) => {
            const Icon = b.icon;
            return (
              <div
                key={idx}
                className="flex items-start gap-4 rounded-2xl border border-slate-200/90 bg-slate-50/50 p-5 shadow-2xs hover:bg-white hover:border-brand-blue/30 hover:shadow-card transition-all"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-brand-blue">
                  <Icon className="size-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{b.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{b.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
