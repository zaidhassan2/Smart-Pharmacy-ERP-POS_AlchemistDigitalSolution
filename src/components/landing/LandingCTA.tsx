import { ArrowRight, ShieldCheck, HeartPulse } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingCTAProps {
  onOpenApp: (view?: string) => void;
}

export function LandingCTA({ onOpenApp }: LandingCTAProps) {
  return (
    <section className="py-20 bg-gradient-to-tr from-slate-900 via-deep-blue to-slate-950 text-white relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-1/2 left-1/2 h-[450px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400/10 blur-[130px]" />
      </div>

      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold text-cyan-300">
          <HeartPulse className="size-3.5" />
          <span>Intelligent Healthcare Operations</span>
        </div>

        <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl text-white">
          Take Control of Your Pharmacy Operations
        </h2>

        <p className="mx-auto mt-4 max-w-2xl text-base text-slate-300 sm:text-lg">
          Bring inventory, procurement, billing, expiry tracking and reporting together with MediFlow ERP. Experience the full demonstration platform now.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Button
            size="lg"
            onClick={() => onOpenApp("dashboard")}
            className="gap-2 rounded-full bg-cyan-400 px-8 text-sm font-bold text-slate-950 shadow-lg hover:bg-cyan-300 transition-all hover:scale-105"
          >
            <span>Get Started</span>
            <ArrowRight className="size-4" />
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => onOpenApp("pos")}
            className="gap-2 rounded-full border-slate-700 bg-slate-800/80 px-6 text-sm font-bold text-white hover:bg-slate-700"
          >
            <span>Launch POS Billing Terminal</span>
          </Button>
        </div>

        <p className="mt-6 text-xs text-slate-400">
          Demonstration platform ready · Full interactive pharmacy modules loaded
        </p>
      </div>
    </section>
  );
}
