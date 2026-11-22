import { LandingHeader } from "./LandingHeader";
import { LandingHero } from "./LandingHero";
import { LandingProductOverview } from "./LandingProductOverview";
import { LandingCoreFeatures } from "./LandingCoreFeatures";
import { LandingAIShowcase } from "./LandingAIShowcase";
import { LandingPOSShowcase } from "./LandingPOSShowcase";
import { LandingBenefits } from "./LandingBenefits";
import { LandingHowItWorks } from "./LandingHowItWorks";
import { LandingCTA } from "./LandingCTA";
import { LandingFooter } from "./LandingFooter";

interface LandingPageProps {
  onOpenApp: (view?: string) => void;
  onOpenLogin: () => void;
}

export function LandingPage({ onOpenApp, onOpenLogin }: LandingPageProps) {
  const handleScrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen bg-[#F6FAFD] text-slate-800 antialiased selection:bg-brand-blue selection:text-white">
      {/* Floating Header */}
      <LandingHeader
        onNavigateSection={handleScrollToSection}
        onOpenApp={onOpenApp}
        onOpenLogin={onOpenLogin}
      />

      <main>
        {/* Hero Section */}
        <div id="hero">
          <LandingHero
            onOpenApp={onOpenApp}
            onExploreFeatures={() => handleScrollToSection("features")}
          />
        </div>

        {/* Product Overview Section */}
        <LandingProductOverview onOpenApp={onOpenApp} />

        {/* Core Features Section */}
        <LandingCoreFeatures onOpenApp={onOpenApp} />

        {/* AI-Powered Procurement Showcase */}
        <LandingAIShowcase onOpenApp={onOpenApp} />

        {/* POS Showcase */}
        <LandingPOSShowcase onOpenApp={onOpenApp} />

        {/* How It Works Section */}
        <LandingHowItWorks onOpenApp={onOpenApp} />

        {/* Benefits Section */}
        <LandingBenefits />

        {/* Call To Action */}
        <LandingCTA onOpenApp={onOpenApp} />
      </main>

      {/* Footer */}
      <LandingFooter onOpenApp={onOpenApp} />
    </div>
  );
}
