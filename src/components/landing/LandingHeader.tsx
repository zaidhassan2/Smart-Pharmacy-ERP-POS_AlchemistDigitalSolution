import { useState } from "react";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";

interface LandingHeaderProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenLogin: () => void;
}

const NAV_LINKS = [
  { label: "Home", id: "hero" },
  { label: "About Us", id: "about-us" },
  { label: "Services", id: "services" },
  { label: "How It Works", id: "how-it-works" },
  { label: "Support", id: "support" },
] as const;

export function LandingHeader({ onNavigateSection, onOpenLogin }: LandingHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = (id: string) => {
    setMenuOpen(false);
    onNavigateSection(id);
  };

  return (
    <header className="sticky top-0 z-50 w-full px-4 pt-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl items-center justify-between">
        {/* Brand Logo */}
        <button
          onClick={() => navigate("hero")}
          className="text-left group transition-transform active:scale-95"
        >
          <BrandLogo size="md" />
        </button>

        {/* Center Frosted Pill Navigation (desktop) */}
        <nav className="hidden md:flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/80 px-5 py-2 shadow-sm backdrop-blur-md">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              onClick={() => navigate(link.id)}
              className="rounded-full px-3.5 py-1 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 active:scale-95"
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Right: Sign In + mobile menu toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenLogin}
            className="rounded-full bg-slate-950 px-5 sm:px-6 py-2 text-sm font-semibold text-white shadow-md hover:bg-slate-800 transition-all active:scale-95 cursor-pointer"
          >
            Sign In
          </button>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className="md:hidden flex size-10 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-slate-700 shadow-sm backdrop-blur-md transition active:scale-95"
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {menuOpen && (
        <nav className="md:hidden mx-auto mt-3 max-w-7xl rounded-2xl border border-slate-200/80 bg-white/95 p-2 shadow-lg backdrop-blur-md">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              onClick={() => navigate(link.id)}
              className="flex w-full items-center rounded-xl px-4 py-3 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100 active:scale-[0.98]"
            >
              {link.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
