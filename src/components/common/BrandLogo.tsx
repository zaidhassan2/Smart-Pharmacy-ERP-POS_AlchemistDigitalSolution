interface BrandLogoProps {
  className?: string;
  iconOnly?: boolean;
  size?: "sm" | "md" | "lg";
  theme?: "light" | "dark";
}

const logoHeights = {
  sm: "h-7",
  md: "h-9",
  lg: "h-11",
};

const textSizes = {
  sm: "text-base",
  md: "text-lg sm:text-xl",
  lg: "text-2xl",
};

export function BrandLogo({
  className = "",
  iconOnly = false,
  size = "md",
  theme = "light",
}: BrandLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src="/logo.png"
        alt="MediFlow"
        className={`${logoHeights[size]} w-auto shrink-0 object-contain ${
          theme === "dark" ? "drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]" : ""
        }`}
      />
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
