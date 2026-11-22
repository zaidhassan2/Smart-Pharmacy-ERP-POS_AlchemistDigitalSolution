import { ArrowRight, Sparkles, CheckCircle2, ShieldCheck, HeartPulse, Pill, Zap, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingHeroProps {
  onOpenApp: (view?: string) => void;
  onExploreFeatures: () => void;
}

export function LandingHero({ onOpenApp, onExploreFeatures }: LandingHeroProps) {
  return (
    <section className="relative overflow-hidden pt-8 pb-16 lg:pt-14 lg:pb-24">
      {/* Background Soft Healthcare & Crystalline Ambiance */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[600px] w-[1000px] -translate-x-1/2 rounded-full bg-gradient-to-b from-sky-200/50 via-cyan-100/30 to-transparent blur-3xl" />
        <div className="absolute top-60 right-10 h-72 w-72 rounded-full bg-cyan-200/40 blur-2xl" />
        <div className="absolute top-80 left-10 h-80 w-80 rounded-full bg-blue-200/30 blur-2xl" />
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Hero Text Container */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-blue/20 bg-white/80 px-3.5 py-1 text-xs font-semibold text-deep-blue shadow-2xs backdrop-blur-md">
            <span className="flex size-2 rounded-full bg-cyan-bright animate-pulse" />
            <Sparkles className="size-3.5 text-brand-blue" />
            <span>Next-Gen Pharmacy Management ERP</span>
          </div>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Run Your Pharmacy Smarter with{" "}
            <span className="bg-gradient-to-r from-brand-blue via-cyan-500 to-deep-blue bg-clip-text text-transparent">
              MediFlow
            </span>
          </h1>

          <p className="mt-5 text-base text-slate-600 sm:text-lg lg:text-xl leading-relaxed">
            One powerful, intelligent platform to manage your medicine inventory, supplier procurement, batch expiry tracking, FEFO-based counter billing, and clinical pharmacy operations.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Button
              size="lg"
              onClick={() => onOpenApp("dashboard")}
              className="gap-2 rounded-full bg-slate-900 px-6 text-sm font-semibold text-white shadow-md hover:bg-slate-800 hover:shadow-lg transition-all"
            >
              <span>Get Started</span>
              <ArrowRight className="size-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={onExploreFeatures}
              className="gap-2 rounded-full border-slate-300 bg-white/90 px-6 text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <span>Explore Features</span>
              <ChevronRight className="size-4 text-slate-400" />
            </Button>
          </div>

          {/* Highlights checklist */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" />
              FEFO Batch Allocation
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" />
              AI Supplier Invoice Scanning
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" />
              Multi-Counter POS
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" />
              Local PKR Formatting
            </span>
          </div>
        </div>

        {/* Hero Visual Mockup: Laptop Device with MediFlow Dashboard inside */}
        <div className="relative mt-12 sm:mt-16">
          {/* 3D Crystalline & Molecular Decor (Inspired by Carefinity reference) */}
          <div className="pointer-events-none absolute -left-12 bottom-6 z-20 hidden lg:block">
            <div className="flex items-center gap-2 rounded-2xl border border-white/80 bg-white/80 p-3 shadow-card backdrop-blur-md">
              <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-tr from-cyan-400 to-blue-600 text-white shadow-sm">
                <Pill className="size-5" />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-900">FEFO Allocation</p>
                <p className="text-[10px] text-slate-500">Earliest-expiry auto selected</p>
              </div>
            </div>
          </div>

          <div className="pointer-events-none absolute -right-6 top-10 z-20 hidden lg:block">
            <div className="flex items-center gap-2 rounded-2xl border border-white/80 bg-white/80 p-3 shadow-card backdrop-blur-md">
              <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-400 to-teal-600 text-white shadow-sm">
                <Zap className="size-5" />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-900">AI Invoice Sync</p>
                <p className="text-[10px] text-slate-500">99.4% auto-reconciliation</p>
              </div>
            </div>
          </div>

          {/* Laptop Frame */}
          <div className="relative mx-auto max-w-5xl rounded-3xl border border-slate-300/80 bg-slate-950 p-2.5 shadow-2xl ring-1 ring-slate-900/10 sm:p-3.5">
            {/* Laptop Notch & Camera */}
            <div className="flex items-center justify-center pb-2">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-slate-700" />
                <span className="size-1 rounded-full bg-cyan-400" />
              </div>
            </div>

            {/* Laptop Screen Content: MediFlow UI Snapshot */}
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-50 shadow-inner">
              {/* Mockup Header */}
              <div className="flex h-11 items-center justify-between border-b border-slate-200 bg-white px-4">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <span className="size-2.5 rounded-full bg-rose-400" />
                    <span className="size-2.5 rounded-full bg-amber-400" />
                    <span className="size-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 pl-2">MediFlow ERP · Central Pharmacy Lahore</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                    Live System Synchronized
                  </span>
                  <Button
                    size="sm"
                    onClick={() => onOpenApp("dashboard")}
                    className="h-7 rounded-lg bg-brand-blue px-2.5 text-[11px] font-bold text-white hover:bg-deep-blue"
                  >
                    Open Live App
                  </Button>
                </div>
              </div>

              {/* Mockup Body Preview */}
              <div className="grid grid-cols-12 gap-3 p-4 bg-slate-50">
                {/* Mockup Mini KPIs */}
                <div className="col-span-12 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Today's Sales</p>
                    <p className="text-base font-bold text-slate-900 mt-1">Rs. 85,400</p>
                    <span className="text-[10px] font-bold text-emerald-600">+12.5% vs yesterday</span>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Monthly Revenue</p>
                    <p className="text-base font-bold text-slate-900 mt-1">Rs. 12,45,800</p>
                    <span className="text-[10px] font-bold text-emerald-600">+8.2% this month</span>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Total Medicines</p>
                    <p className="text-base font-bold text-slate-900 mt-1">1,248 SKUs</p>
                    <span className="text-[10px] font-bold text-cyan-600">42 nearing expiry</span>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Stock Valuation</p>
                    <p className="text-base font-bold text-slate-900 mt-1">Rs. 18,75,000</p>
                    <span className="text-[10px] font-bold text-brand-blue">Active inventory</span>
                  </div>
                </div>

                {/* Mockup Mini Chart & Alert Card */}
                <div className="col-span-12 lg:col-span-8 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-800">Sales Overview Trend</span>
                    <span className="text-[10px] font-semibold text-brand-blue">Daily Volume (PKR)</span>
                  </div>
                  <div className="h-32 w-full flex items-end gap-2 pt-3 px-2">
                    {[45, 62, 54, 78, 69, 92, 85].map((val, idx) => (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                        <div
                          className="w-full rounded-t-md bg-gradient-to-t from-brand-blue to-cyan-bright transition-all"
                          style={{ height: `${val}%` }}
                        />
                        <span className="text-[9px] text-slate-400">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][idx]}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="col-span-12 lg:col-span-4 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-800">Expiry Vigilance</span>
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700">3 Attention</span>
                    </div>
                    <div className="space-y-2 pt-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate text-slate-700 font-medium">Omeprazole 20mg</span>
                        <span className="text-[10px] font-bold text-rose-600">8 days</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate text-slate-700 font-medium">Paracetamol Syrup</span>
                        <span className="text-[10px] font-bold text-amber-600">16 days</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate text-slate-700 font-medium">Insulin Glargine</span>
                        <span className="text-[10px] font-bold text-amber-600">26 days</span>
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onOpenApp("expiry")}
                    className="w-full mt-3 h-7 text-[11px] font-semibold text-brand-blue"
                  >
                    View All Batches
                  </Button>
                </div>
              </div>
            </div>

            {/* Laptop Base Stand */}
            <div className="mx-auto mt-2 h-2.5 w-40 rounded-b-xl bg-slate-800 shadow-md" />
          </div>
        </div>
      </div>
    </section>
  );
}
