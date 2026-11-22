import { Building2, Boxes, ShoppingBag, BarChart2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingHowItWorksProps {
  onOpenApp: (view?: string) => void;
}

export function LandingHowItWorks({ onOpenApp }: LandingHowItWorksProps) {
  const steps = [
    {
      step: "01",
      title: "Set Up Your Pharmacy",
      desc: "Configure pharmacy profile, DRAP drug sale license numbers, tax rates, receipt headers, and cashier role permissions.",
      icon: Building2,
      route: "settings",
    },
    {
      step: "02",
      title: "Organize Your Inventory",
      desc: "Set up categories, import medicines with generic formulas, enter batch details with expiry dates, and assign reorder thresholds.",
      icon: Boxes,
      route: "inventory",
    },
    {
      step: "03",
      title: "Manage Procurement & Sales",
      desc: "Scan distributor invoices with AI, match purchase orders, and conduct fast counter sales using FEFO-enforced point of sale.",
      icon: ShoppingBag,
      route: "pos",
    },
    {
      step: "04",
      title: "Monitor Performance & Expiries",
      desc: "Track daily sales, batch expirations, supplier debit notes, and review profit & loss statements from your centralized executive dashboard.",
      icon: BarChart2,
      route: "dashboard",
    },
  ];

  return (
    <section id="how-it-works" className="py-20 bg-slate-50 border-t border-slate-200/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="rounded-full bg-cyan-bright/15 px-3 py-1 text-xs font-bold text-deep-blue uppercase tracking-wider">
            Quick Implementation
          </span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Four Simple Steps to a Modern Pharmacy
          </h2>
          <p className="mt-3 text-base text-slate-600 sm:text-lg">
            From initial master data setup to live retail counter dispensing in less than a day.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, idx) => {
            const Icon = s.icon;
            return (
              <div
                key={idx}
                className="relative rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs hover:shadow-card transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-sky-soft text-brand-blue font-bold text-sm">
                      <Icon className="size-5" />
                    </span>
                    <span className="text-2xl font-black text-slate-200 tracking-tight">
                      {s.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{s.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{s.desc}</p>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onOpenApp(s.route)}
                    className="w-full justify-between p-0 text-xs font-bold text-brand-blue hover:text-deep-blue hover:bg-transparent"
                  >
                    <span>Open Module</span>
                    <ArrowRight className="size-3.5" />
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
