import { useState } from "react";
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Check,
  Database,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingAIShowcaseProps {
  onOpenApp: (view?: string) => void;
}

export function LandingAIShowcase({ onOpenApp }: LandingAIShowcaseProps) {
  const [activeStep, setActiveStep] = useState(2);

  const steps = [
    { num: 1, title: "Upload Supplier Invoice", subtitle: "PDF or Image Scan" },
    { num: 2, title: "AI Data Extraction", subtitle: "OCR & Field Mapping" },
    { num: 3, title: "Review Extracted Items", subtitle: "Batch, Qty & Trade Price" },
    { num: 4, title: "Match Purchase Orders", subtitle: "Reconcile Inward Order" },
    { num: 5, title: "Confirm Stock Entry", subtitle: "Automatic Inventory Inward" },
  ];

  return (
    <section id="ai-procurement" className="py-20 bg-slate-900 text-white relative overflow-hidden">
      {/* Background Glow */}
      <div className="pointer-events-none absolute inset-0 -z-0">
        <div className="absolute top-1/4 left-1/2 h-[500px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/10 blur-[120px]" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold text-cyan-400 border border-cyan-500/20">
            <Sparkles className="size-3.5" />
            AI-Assisted Supply Chain
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl text-white">
            From Supplier Paper Bill to Inventory in 30 Seconds
          </h2>
          <p className="mt-3 text-base text-slate-300 sm:text-lg">
            MediFlow parses distributor invoices, maps batches, validates trade discounts, and
            reconciles line items against open purchase orders.
          </p>
        </div>

        {/* 5-Step Process Indicator Bar */}
        <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {steps.map((step) => {
            const isActive = step.num === activeStep;
            const isCompleted = step.num < activeStep;
            return (
              <button
                key={step.num}
                onClick={() => setActiveStep(step.num)}
                className={`relative flex flex-col items-start rounded-xl p-3 text-left transition-all ${
                  isActive
                    ? "border border-cyan-400/40 bg-slate-800/90 shadow-md ring-1 ring-cyan-400/30"
                    : isCompleted
                      ? "border border-slate-700 bg-slate-800/40 hover:bg-slate-800/70"
                      : "border border-slate-800 bg-slate-800/20 opacity-60 hover:opacity-100"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`flex size-6 items-center justify-center rounded-full text-xs font-bold ${
                      isActive
                        ? "bg-cyan-400 text-slate-950 font-black"
                        : isCompleted
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                          : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    {isCompleted ? <Check className="size-3.5" /> : step.num}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Step 0{step.num}
                  </span>
                </div>
                <p className="mt-2 text-xs font-bold text-white">{step.title}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">{step.subtitle}</p>
              </button>
            );
          })}
        </div>

        {/* Interactive UI Mockup: Simulated Invoice Extraction */}
        <div className="mt-10 overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-800/90 shadow-2xl backdrop-blur-md">
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between border-b border-slate-700 px-5 py-3.5 bg-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-400">
                <FileText className="size-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-white">Invoice_WellSpring_PO184_Scan.pdf</p>
                <p className="text-[10px] text-slate-400">
                  Supplier: WellSpring Distributors · Dated: 20 Nov 2026
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/20">
                Simulated AI Extraction · 100% Parsed
              </span>
              <Button
                size="sm"
                onClick={() => onOpenApp("ai-invoice")}
                className="h-7 rounded-lg bg-cyan-500 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                Launch AI Module
              </Button>
            </div>
          </div>

          {/* Table Preview */}
          <div className="overflow-x-auto p-4">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-700 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pl-2">Detected Medicine</th>
                  <th className="pb-3">Batch Code</th>
                  <th className="pb-3">Expiry Date</th>
                  <th className="pb-3 text-right">Invoiced Qty</th>
                  <th className="pb-3 text-right">Trade Price</th>
                  <th className="pb-3 text-right">MRP</th>
                  <th className="pb-3 text-center">PO Match Status</th>
                  <th className="pb-3 pr-2 text-right">Line Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60 text-slate-200">
                <tr className="hover:bg-slate-750">
                  <td className="py-3 pl-2 font-bold text-white">Panadol Extra 500mg</td>
                  <td className="py-3 font-mono text-cyan-300">MF24190</td>
                  <td className="py-3">15 Jan 2028</td>
                  <td className="py-3 text-right font-semibold">500 units</td>
                  <td className="py-3 text-right">Rs. 24.50</td>
                  <td className="py-3 text-right">Rs. 30.00</td>
                  <td className="py-3 text-center">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                      <CheckCircle2 className="size-3" /> Exact PO Match
                    </span>
                  </td>
                  <td className="py-3 pr-2 text-right text-cyan-400 font-semibold cursor-pointer">
                    Verify
                  </td>
                </tr>
                <tr className="hover:bg-slate-750">
                  <td className="py-3 pl-2 font-bold text-white">Risek 40mg Capsules</td>
                  <td className="py-3 font-mono text-cyan-300">MF24188</td>
                  <td className="py-3">18 Jan 2028</td>
                  <td className="py-3 text-right font-semibold">300 units</td>
                  <td className="py-3 text-right">Rs. 145.00</td>
                  <td className="py-3 text-right">Rs. 180.00</td>
                  <td className="py-3 text-center">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                      <CheckCircle2 className="size-3" /> Exact PO Match
                    </span>
                  </td>
                  <td className="py-3 pr-2 text-right text-cyan-400 font-semibold cursor-pointer">
                    Verify
                  </td>
                </tr>
                <tr className="hover:bg-slate-750">
                  <td className="py-3 pl-2 font-bold text-white">Cetirizine 10mg Tablets</td>
                  <td className="py-3 font-mono text-cyan-300">MF24192</td>
                  <td className="py-3">22 Nov 2027</td>
                  <td className="py-3 text-right font-semibold">250 units</td>
                  <td className="py-3 text-right">Rs. 28.00</td>
                  <td className="py-3 text-right">Rs. 38.00</td>
                  <td className="py-3 text-center">
                    <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                      <CheckCircle2 className="size-3" /> Matched PO-0184
                    </span>
                  </td>
                  <td className="py-3 pr-2 text-right text-cyan-400 font-semibold cursor-pointer">
                    Verify
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between border-t border-slate-700 bg-slate-800/80 px-5 py-3 text-xs">
            <span className="text-slate-400">
              Total Invoice Amount: <strong className="text-white font-bold">Rs. 62,750</strong>{" "}
              (Tax Exempted)
            </span>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenApp("ai-invoice")}
                className="h-8 rounded-lg border-slate-600 text-xs text-white hover:bg-slate-700"
              >
                Edit Extracted Fields
              </Button>
              <Button
                size="sm"
                onClick={() => onOpenApp("ai-invoice")}
                className="h-8 rounded-lg bg-emerald-500 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                Confirm & Add to Inventory
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
