import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingHeaderProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenLogin: () => void;
}

export function LandingHeader({ onNavigateSection, onOpenLogin }: LandingHeaderProps) {
  return (
    <header className="sticky top-0 z-50 w-full px-4 pt-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl items-center justify-between">
        {/* Brand Logo (Carefinity Style: Icon + Name) */}
        <button
          onClick={() => onNavigateSection("hero")}
          className="flex items-center gap-2.5 text-left group transition-transform active:scale-95"
        >
          <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-tr from-brand-blue to-cyan-bright text-white shadow-xs transition group-hover:shadow-md">
            <Plus className="size-5 stroke-[2.75]" />
          </div>
          <div className="leading-none">
            <span className="text-xl font-bold tracking-tight text-slate-900 font-sans">MediFlow</span>
          </div>
        </button>

        {/* Floating Center Frosted Navigation Pill (Strictly matching Reference Image: Home, About Us, Services, How It Works, Support) */}
        <nav className="flex items-center gap-1 sm:gap-2 rounded-full border border-slate-200/80 bg-white/80 px-4 sm:px-6 py-2 shadow-sm backdrop-blur-md">
          <button
            onClick={() => onNavigateSection("hero")}
            className="rounded-full px-3 py-1 text-xs sm:text-sm font-medium text-slate-700 transition hover:text-slate-950"
          >
            Home
          </button>
          <button
            onClick={() => onNavigateSection("about-us")}
            className="rounded-full px-3 py-1 text-xs sm:text-sm font-medium text-slate-700 transition hover:text-slate-950"
          >
            About Us
          </button>
          <button
            onClick={() => onNavigateSection("services")}
            className="rounded-full px-3 py-1 text-xs sm:text-sm font-medium text-slate-700 transition hover:text-slate-950"
          >
            Services
          </button>
          <button
            onClick={() => onNavigateSection("how-it-works")}
            className="rounded-full px-3 py-1 text-xs sm:text-sm font-medium text-slate-700 transition hover:text-slate-950"
          >
            How It Works
          </button>
          <button
            onClick={() => onNavigateSection("support")}
            className="rounded-full px-3 py-1 text-xs sm:text-sm font-medium text-slate-700 transition hover:text-slate-950"
          >
            Support
          </button>
        </nav>

        {/* Right Action: Sleek Black Rounded Pill Button matching the Reference Image */}
        <div className="flex items-center gap-2">
          <Button
            onClick={onOpenLogin}
            className="rounded-full bg-slate-950 px-5 sm:px-6 py-2 text-xs sm:text-sm font-semibold text-white shadow-md hover:bg-slate-800 transition-all active:scale-95 cursor-pointer"
          >
            Sign In
          </Button>
        </div>
      </div>
    </header>
  );
}
