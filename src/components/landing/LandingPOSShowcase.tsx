import {
  ShoppingCart,
  Search,
  Receipt,
  ArrowRight,
  ShieldCheck,
  Check,
  Plus,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingPOSShowcaseProps {
  onOpenApp: (view?: string) => void;
}

export function LandingPOSShowcase({ onOpenApp }: LandingPOSShowcaseProps) {
  return (
    <section id="pos-showcase" className="py-20 bg-slate-50 border-b border-slate-200/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 uppercase tracking-wider">
            High-Throughput Counter Billing
          </span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            FEFO-Enforced Point of Sale Interface
          </h2>
          <p className="mt-3 text-base text-slate-600 sm:text-lg">
            Guarantees that your pharmacy staff dispenses earliest-expiry valid batches first, while
            preventing accidental sale of expired stock.
          </p>
        </div>

        {/* POS Preview Window */}
        <div className="mt-12 overflow-hidden rounded-3xl border border-slate-300/80 bg-white shadow-xl">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between border-b border-slate-200 bg-slate-100/80 px-6 py-3.5">
            <div className="flex items-center gap-3">
              <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-600 text-white font-bold">
                POS
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Counter #01 · Fast Dispensing Terminal
                </p>
                <p className="text-[10px] text-slate-500">
                  Cashier: S. Khan · Patient: Walk-in / Ayesha Malik
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                FEFO Batch Lock Active
              </span>
              <Button
                size="sm"
                onClick={() => onOpenApp("pos")}
                className="h-8 rounded-lg bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800"
              >
                Launch Dedicated POS
              </Button>
            </div>
          </div>

          {/* 2-Panel Layout Preview */}
          <div className="grid grid-cols-12 min-h-[460px]">
            {/* Left Panel: Medicine Search & Quick Add */}
            <div className="col-span-12 lg:col-span-7 border-r border-slate-200 p-5 bg-white">
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  readOnly
                  value="Panadol Extra 500mg"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-4 py-2 text-xs font-medium text-slate-800"
                />
              </div>

              {/* Medicine Result Card */}
              <div className="rounded-xl border border-brand-blue/30 bg-sky-50/50 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="rounded bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold text-brand-blue uppercase">
                      Tablets · GSK
                    </span>
                    <h4 className="mt-1 text-sm font-bold text-slate-900">Panadol Extra 500mg</h4>
                    <p className="text-[11px] text-slate-500">
                      Paracetamol 500mg + Caffeine 65mg · Total 840 in stock
                    </p>
                  </div>
                  <span className="text-sm font-bold text-slate-900">Rs. 30.00 / pack</span>
                </div>

                {/* Batch Allocation Pill (FEFO Rule Demonstration) */}
                <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/80 p-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="flex size-5 items-center justify-center rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                      ✓
                    </span>
                    <div>
                      <p className="font-bold text-emerald-900">
                        Auto-Selected Batch: MF24115 (FEFO)
                      </p>
                      <p className="text-[10px] text-emerald-700">
                        Expires: 10 Oct 2027 · Available: 360 units
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-emerald-800">Earliest Valid</span>
                </div>
              </div>

              {/* Second item preview */}
              <div className="mt-3 rounded-xl border border-slate-200 p-3.5 flex items-center justify-between">
                <div>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 uppercase">
                    Capsules · Getz
                  </span>
                  <h4 className="mt-1 text-xs font-bold text-slate-900">Risek 40mg Capsules</h4>
                  <p className="text-[10px] text-slate-500">Batch MF24188 (Exp: 18 Jan 2028)</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-900">Rs. 180.00</span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs font-semibold text-brand-blue"
                  >
                    <Plus className="size-3 mr-1" /> Add
                  </Button>
                </div>
              </div>
            </div>

            {/* Right Panel: Active Cart & Receipt Calculation */}
            <div className="col-span-12 lg:col-span-5 p-5 bg-slate-50 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <ShoppingCart className="size-4 text-emerald-600" />
                    <span>Current Cart (3 items)</span>
                  </span>
                  <span className="text-[11px] font-semibold text-brand-blue">
                    Invoice: INV-10483
                  </span>
                </div>

                <div className="divide-y divide-slate-200/70 pt-2 space-y-2">
                  <div className="flex items-center justify-between text-xs py-1.5">
                    <div>
                      <p className="font-bold text-slate-900">Panadol Extra 500mg × 5</p>
                      <p className="text-[10px] text-slate-500">Batch MF24115 · Rs. 30.00</p>
                    </div>
                    <span className="font-bold text-slate-900">Rs. 150.00</span>
                  </div>
                  <div className="flex items-center justify-between text-xs py-1.5">
                    <div>
                      <p className="font-bold text-slate-900">Augmentin 625mg × 2</p>
                      <p className="text-[10px] text-slate-500">Batch MF24177 · Rs. 220.00</p>
                    </div>
                    <span className="font-bold text-slate-900">Rs. 440.00</span>
                  </div>
                  <div className="flex items-center justify-between text-xs py-1.5">
                    <div>
                      <p className="font-bold text-slate-900">Insulin Glargine Pen × 1</p>
                      <p className="text-[10px] text-slate-500">Batch MF24199 · Rs. 1,480.00</p>
                    </div>
                    <span className="font-bold text-slate-900">Rs. 1,480.00</span>
                  </div>
                </div>
              </div>

              {/* Bill Summary */}
              <div className="border-t border-slate-200 pt-3">
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>Rs. 2,070.00</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Discount (Special 5%)</span>
                    <span className="text-emerald-600">-Rs. 103.50</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Sales Tax (0%)</span>
                    <span>Rs. 0.00</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
                    <span>Grand Total</span>
                    <span className="text-emerald-700">Rs. 1,966.50</span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenApp("pos")}
                    className="h-9 rounded-xl text-xs font-bold text-slate-700"
                  >
                    Print Receipt
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => onOpenApp("pos")}
                    className="h-9 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    Complete Sale
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
