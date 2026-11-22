import { ArrowRight, HeartPulse } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";

interface LandingHeroProps {
  onOpenApp: (view?: string) => void;
  onOpenLogin: () => void;
}

export function LandingHero({ onOpenApp, onOpenLogin }: LandingHeroProps) {
  return (
    <section className="relative overflow-hidden pt-4 pb-16 lg:pt-6 lg:pb-24">
      {/* Page background soft icy blue gradient */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-[#EBF5FC] via-[#F4FAFD] to-[#DCEEFA]" />
        <div className="absolute top-0 left-1/2 h-[600px] w-[1200px] -translate-x-1/2 rounded-full bg-gradient-to-b from-sky-200/30 via-cyan-100/15 to-transparent blur-3xl" />
      </div>

      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        {/* Laptop Frame */}
        <div className="relative mx-auto max-w-6xl">
          {/* Laptop Outer Bezel – very dark slate-950 */}
          <div className="relative rounded-[2.5rem] border border-slate-700/60 bg-slate-950 p-3 sm:p-4 shadow-[0_32px_72px_-15px_rgba(15,23,42,0.45)] ring-1 ring-slate-800/80">
            {/* Camera Notch Bar */}
            <div className="absolute top-3 sm:top-4 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center">
              <div className="h-4 w-28 sm:w-36 rounded-b-xl bg-slate-950 flex items-center justify-center gap-2">
                <span className="size-1.5 rounded-full bg-slate-800" />
                <span className="size-1.5 rounded-full bg-cyan-400/80 shadow-[0_0_6px_rgba(34,211,238,0.8)]" />
              </div>
            </div>

            {/* ===== LAPTOP SCREEN: reproduces the website's own hero design ===== */}
            <div className="relative overflow-hidden rounded-[1.8rem] bg-gradient-to-b from-[#EBF5FC] via-[#F1F8FD] to-[#D6EAF8] text-slate-900 shadow-inner min-h-[560px] sm:min-h-[620px] lg:min-h-[680px] flex flex-col justify-between p-5 sm:p-9 lg:p-12">
              {/* Soft background landscape shapes */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {/* Snowy hills SVG */}
                <svg
                  className="absolute bottom-0 left-0 right-0 w-full h-[52%] opacity-60"
                  viewBox="0 0 1440 400"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M0,280 C320,240 460,330 720,290 C980,250 1150,310 1440,270 L1440,400 L0,400 Z"
                    fill="url(#snowGrad1)"
                  />
                  <path
                    d="M0,320 C240,290 540,350 840,310 C1140,270 1320,330 1440,310 L1440,400 L0,400 Z"
                    fill="url(#snowGrad2)"
                  />
                  <defs>
                    <linearGradient id="snowGrad1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C8E4F5" stopOpacity="0.8" />
                      <stop offset="100%" stopColor="#DDF0FC" stopOpacity="0.9" />
                    </linearGradient>
                    <linearGradient id="snowGrad2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#AACCEB" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#D4E9F9" stopOpacity="1" />
                    </linearGradient>
                  </defs>
                </svg>
                {/* Calm water reflection */}
                <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-[#A8D4F0]/50 via-[#C8E4F8]/30 to-transparent" />
                {/* Sparkle highlights */}
                <div className="absolute top-1/4 right-1/4 size-1 rounded-full bg-white shadow-[0_0_8px_#fff]" />
                <div className="absolute top-1/3 left-1/3 size-1.5 rounded-full bg-cyan-200 shadow-[0_0_10px_#22d3ee]" />
                <div className="absolute top-1/2 right-1/3 size-1 rounded-full bg-white shadow-[0_0_6px_#fff]" />
              </div>

              {/* In-screen floating header (mini replica of the real header) */}
              <div className="relative z-20 flex items-center justify-between">
                {/* Logo */}
                <BrandLogo size="sm" />

                {/* Frosted pill nav */}
                <nav className="hidden sm:flex items-center gap-0.5 rounded-full border border-white/70 bg-white/75 px-4 py-1.5 shadow-xs backdrop-blur-md">
                  {["Home", "About Us", "Services", "How It Works", "Support"].map((label) => (
                    <span
                      key={label}
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-medium text-slate-700"
                    >
                      {label}
                    </span>
                  ))}
                </nav>

                {/* Sign In pill */}
                <button
                  onClick={onOpenLogin}
                  className="rounded-full bg-slate-950 px-3.5 py-1 text-[10px] font-semibold text-white shadow-xs hover:bg-slate-800 transition active:scale-95"
                >
                  Sign In
                </button>
              </div>

              {/* Main stage: Headline (left) + Crystalline 3D glass sculpture (center-right) */}
              <div className="relative z-10 my-auto grid grid-cols-12 items-center gap-6 pt-5 sm:pt-8">
                {/* Left: Bold headline + CTA */}
                <div className="col-span-12 lg:col-span-6 text-left space-y-4">
                  <h1
                    className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-normal tracking-tight text-slate-900 leading-[1.1]"
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  >
                    Smarter
                    <br />
                    <span className="font-semibold">Healthcare</span>
                    <br />
                    Better Living
                  </h1>

                  <p className="hidden sm:block text-xs text-slate-600 max-w-xs leading-relaxed">
                    Comprehensive digital health solutions empowering patient care, preventive
                    measures, and personalized wellness.
                  </p>

                  <div className="pt-1 flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={onOpenLogin}
                      className="rounded-full bg-slate-950 px-5 sm:px-6 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md hover:bg-slate-800 transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
                    >
                      <span>Explore Platform</span>
                      <ArrowRight className="size-3.5" />
                    </button>
                    <button
                      onClick={() => onOpenApp("dashboard")}
                      className="rounded-full border border-slate-300/80 bg-white/70 backdrop-blur-sm px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-white transition-all cursor-pointer"
                    >
                      Enter ERP System
                    </button>
                  </div>
                </div>

                {/* Center-right: Crystalline glass sculpture */}
                <div className="col-span-12 lg:col-span-6 relative flex items-center justify-center">
                  <div className="relative size-56 sm:size-72 lg:size-[340px] flex items-center justify-center drop-shadow-[0_16px_32px_rgba(6,182,212,0.22)]">
                    <svg
                      viewBox="0 0 400 400"
                      className="w-full h-full animate-float-slow"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <defs>
                        <linearGradient id="crystalEdge" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
                          <stop offset="30%" stopColor="#a5f3fc" stopOpacity="0.7" />
                          <stop offset="70%" stopColor="#38bdf8" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.8" />
                        </linearGradient>
                        <linearGradient id="crystalBody" x1="10%" y1="10%" x2="90%" y2="90%">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.5" />
                          <stop offset="40%" stopColor="#cffafe" stopOpacity="0.25" />
                          <stop offset="75%" stopColor="#7dd3fc" stopOpacity="0.2" />
                          <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.45" />
                        </linearGradient>
                        <linearGradient id="specularGlow" x1="0%" y1="50%" x2="100%" y2="50%">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.8" />
                          <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.5" />
                          <stop offset="100%" stopColor="#0284c7" stopOpacity="0.1" />
                        </linearGradient>
                        <filter id="glassBlur" x="-20%" y="-20%" width="140%" height="140%">
                          <feGaussianBlur stdDeviation="3" result="blur" />
                          <feComposite in="SourceGraphic" in2="blur" operator="over" />
                        </filter>
                      </defs>
                      {/* Outer sculpted glass facet */}
                      <path
                        d="M200,60 C260,20 350,60 360,150 C370,240 280,310 200,360 C120,310 30,240 40,150 C50,60 140,20 200,60 Z"
                        fill="url(#crystalBody)"
                        stroke="url(#crystalEdge)"
                        strokeWidth="3.5"
                        filter="url(#glassBlur)"
                      />
                      {/* Inner refraction ribbon */}
                      <path
                        d="M200,90 C240,110 310,130 320,190 C330,250 260,300 200,330 C140,300 70,250 80,190 C90,130 160,110 200,90 Z"
                        fill="none"
                        stroke="url(#specularGlow)"
                        strokeWidth="2.5"
                        strokeDasharray="4 2"
                        opacity="0.85"
                      />
                      {/* Translucent curved glass ribbon */}
                      <path
                        d="M170,110 C220,130 260,180 240,250 C220,310 180,320 160,270 C140,220 130,150 170,110 Z"
                        fill="url(#crystalBody)"
                        stroke="#ffffff"
                        strokeWidth="2"
                        opacity="0.75"
                      />
                      {/* High-gloss specular highlights */}
                      <ellipse
                        cx="140"
                        cy="120"
                        rx="35"
                        ry="12"
                        transform="rotate(-35 140 120)"
                        fill="#ffffff"
                        opacity="0.6"
                      />
                      <ellipse
                        cx="260"
                        cy="140"
                        rx="45"
                        ry="15"
                        transform="rotate(35 260 140)"
                        fill="#ffffff"
                        opacity="0.5"
                      />
                      <circle cx="200" cy="210" r="14" fill="#a5f3fc" opacity="0.7" />
                    </svg>
                  </div>

                  {/* Right sub-text */}
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 max-w-[200px] text-right hidden lg:block">
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Comprehensive digital health solutions empowering patient care, preventive
                      measures, personalized wellness
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom floating accents */}
              <div className="relative z-20 flex items-end justify-between pt-3">
                {/* Bottom left: 3D blue spheres cluster */}
                <div className="flex items-center gap-1.5 opacity-90">
                  <div className="relative size-14 sm:size-18">
                    <div className="absolute left-0 bottom-0 size-6 rounded-full bg-gradient-to-tr from-sky-400 to-cyan-200 shadow-md" />
                    <div className="absolute left-4 bottom-3 size-4 rounded-full bg-gradient-to-tr from-cyan-300 to-white shadow-sm" />
                    <div className="absolute left-8 bottom-0 size-7 rounded-full bg-gradient-to-tr from-blue-500 to-sky-300 shadow-lg" />
                    <div className="absolute left-5 bottom-7 size-3.5 rounded-full bg-gradient-to-tr from-teal-300 to-cyan-100 shadow-xs" />
                  </div>
                  <div className="hidden sm:block text-left pl-0.5">
                    <p className="text-[10px] font-bold text-slate-800">FEFO Precision</p>
                    <p className="text-[9px] text-slate-500">Automated batch rotation</p>
                  </div>
                </div>

                {/* Bottom center: "Personalized Care" card */}
                <div className="flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/80 p-2 sm:p-2.5 shadow-md backdrop-blur-md max-w-[220px] sm:max-w-xs transition hover:shadow-lg">
                  <div className="size-9 sm:size-11 rounded-xl bg-gradient-to-tr from-cyan-500 via-sky-400 to-blue-600 flex items-center justify-center text-white shadow-xs shrink-0">
                    <HeartPulse className="size-5 stroke-[2.2]" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-slate-900 leading-tight">
                      Personalized Care
                    </p>
                    <p className="text-[9px] text-slate-500 line-clamp-1 mt-0.5">
                      Personalized health journeys driven by DRAP safety
                    </p>
                  </div>
                </div>

                {/* Bottom right: DNA helix */}
                <div className="hidden md:flex items-center justify-end w-20 opacity-80">
                  <svg className="w-14 h-10 text-cyan-500" viewBox="0 0 60 40" fill="none">
                    <path
                      d="M5,10 Q15,30 30,20 T55,15"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M5,30 Q15,10 30,20 T55,25"
                      stroke="#38bdf8"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <line x1="12" y1="16" x2="12" y2="24" stroke="currentColor" strokeWidth="1.5" />
                    <line x1="28" y1="19" x2="28" y2="21" stroke="currentColor" strokeWidth="1.5" />
                    <line x1="44" y1="15" x2="44" y2="25" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                </div>
              </div>
            </div>
            {/* ===== END LAPTOP SCREEN ===== */}

            {/* Laptop bottom notch */}
            <div className="mx-auto mt-1.5 h-1.5 w-32 sm:w-48 rounded-full bg-slate-800" />
          </div>

          {/* Laptop base stand */}
          <div className="relative mx-auto -mt-1 h-3 sm:h-4 w-[92%] rounded-b-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 shadow-xl" />
          <div className="mx-auto h-2 w-3/4 rounded-full bg-slate-900/40 blur-md" />
        </div>

        {/* 4-box stats strip */}
        <div className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm text-center">
            <p className="text-lg font-bold text-slate-900">100%</p>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">FEFO Automation</p>
            <p className="text-[10px] text-emerald-600 font-medium mt-0.5">Earliest expiry first</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm text-center">
            <p className="text-lg font-bold text-slate-900">99.4%</p>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">AI Invoice Accuracy</p>
            <p className="text-[10px] text-cyan-600 font-medium mt-0.5">Auto-matched with PO</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm text-center">
            <p className="text-lg font-bold text-slate-900">&lt; 3.2s</p>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">Per Sale</p>
            <p className="text-[10px] text-brand-blue font-medium mt-0.5">Thermal 80mm &amp; A4</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm text-center">
            <p className="text-lg font-bold text-slate-900">Full Audit</p>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">DRAP Compliance</p>
            <p className="text-[10px] text-purple-600 font-medium mt-0.5">
              Controlled batch ledger
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
