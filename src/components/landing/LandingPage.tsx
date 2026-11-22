import { LandingHeader } from "./LandingHeader";
import { LandingHero } from "./LandingHero";
import { LandingAboutUs } from "./LandingAboutUs";
import { LandingProductOverview } from "./LandingProductOverview";
import { LandingCoreFeatures } from "./LandingCoreFeatures";
import { LandingAIShowcase } from "./LandingAIShowcase";
import { LandingPOSShowcase } from "./LandingPOSShowcase";
import { LandingHowItWorks } from "./LandingHowItWorks";
import { LandingSupport } from "./LandingSupport";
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
      {/* Floating Header strictly with public links */}
      <LandingHeader
        onNavigateSection={handleScrollToSection}
        onOpenLogin={onOpenLogin}
      />

      <main>
        {/* Hero Section matching Reference Image */}
        <div id="hero">
          <LandingHero
            onOpenApp={onOpenApp}
            onOpenLogin={onOpenLogin}
          />
        </div>

        {/* About Us Section */}
        <LandingAboutUs />

        {/* Services / Core Capabilities Section */}
        <LandingCoreFeatures onOpenApp={onOpenApp} />

        {/* Compact Product Overview */}
        <LandingProductOverview onOpenApp={onOpenApp} />

        {/* AI-Powered Procurement Showcase */}
        <LandingAIShowcase onOpenApp={onOpenApp} />

        {/* POS Showcase */}
        <LandingPOSShowcase onOpenApp={onOpenApp} />

        {/* How It Works Section */}
        <LandingHowItWorks onOpenApp={onOpenApp} />

        {/* Support Section */}
        <LandingSupport />

        {/* Call To Action */}
        <LandingCTA onOpenApp={onOpenApp} />
      </main>

      {/* Footer */}
      <LandingFooter onOpenApp={onOpenApp} />
    </div>
  );
}
