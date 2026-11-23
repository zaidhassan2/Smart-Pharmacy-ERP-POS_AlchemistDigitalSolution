import React from "react";

interface BrandLogoProps {
  className?: string;
  iconOnly?: boolean;
  size?: "sm" | "md" | "lg";
  theme?: "light" | "dark";
}

export function BrandLogo({
  className = "",
  iconOnly = false,
  size = "md",
  theme = "light",
}: BrandLogoProps) {
  const iconSizes = {
    sm: "size-7",
    md: "size-9",
    lg: "size-11",
  };

  const textSizes = {
    sm: "text-base",
    md: "text-lg sm:text-xl",
    lg: "text-2xl",
  };

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Precision Vector Emblem */}
      <div
        className={`relative flex ${iconSizes[size]} shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-blue via-sky-600 to-teal-500 p-1.5 text-white shadow-sm shadow-brand-blue/20 ring-1 ring-white/20`}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="size-full drop-shadow-xs"
        >
          <defs>
            <linearGradient
              id="logoGradA"
              x1="4"
              y1="4"
              x2="28"
              y2="28"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#FFFFFF" />
              <stop offset="0.5" stopColor="#E0F2FE" />
              <stop offset="1" stopColor="#BAE6FD" />
            </linearGradient>
            <linearGradient
              id="logoGradB"
              x1="16"
              y1="6"
              x2="16"
              y2="26"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#38BDF8" />
              <stop offset="1" stopColor="#0284C7" />
            </linearGradient>
          </defs>

          {/* Professional Medical Cross & Vitality Pulse Intersection */}
          {/* Vertical Capsule */}
          <rect x="12" y="5" width="8" height="22" rx="4" fill="url(#logoGradA)" />
          {/* Horizontal Capsule */}
          <rect x="5" y="12" width="22" height="8" rx="4" fill="url(#logoGradA)" />

          {/* Dynamic Center Pulse Node */}
          <circle cx="16" cy="16" r="3.2" fill="url(#logoGradB)" />

          {/* Fluid Flow Orbitals */}
          <path
            d="M8 8 C11 5, 21 5, 24 8"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path
            d="M24 24 C21 27, 11 27, 8 24"
            stroke="#A7F3D0"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.85"
          />
        </svg>
      </div>

      {!iconOnly && (
        <div className="flex items-baseline tracking-tight">
          <span
            className={`font-bold ${textSizes[size]} ${
              theme === "dark" ? "text-white" : "text-slate-900"
            }`}
          >
            Medi
          </span>
          <span
            className={`font-extrabold ${textSizes[size]} bg-gradient-to-r from-brand-blue to-teal-600 bg-clip-text text-transparent`}
          >
            Flow
          </span>
          <span className="ml-1 text-[9px] font-bold tracking-widest text-brand-blue/80 uppercase">
            ERP
          </span>
        </div>
      )}
    </div>
  );
}
