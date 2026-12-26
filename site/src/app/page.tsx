import { CallbackDialog } from "@/components/CallbackDialog";
import { EarnStrip } from "@/components/EarnStrip";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { Loader } from "@/components/loader/Loader";
import { MeetUps } from "@/components/MeetUps";
import { OnboardingDialog } from "@/components/OnboardingDialog";
import { TopBar } from "@/components/TopBar";
import { TripsSection } from "@/components/trips/TripsSection";
import { Trust } from "@/components/Trust";

// The page, top to bottom, in the order docs/design.md gives.
export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="on-deep sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-deep focus:px-4 focus:py-3 focus:font-semibold"
      >
        Skip to content
      </a>
      <Loader />
      <div className="on-ground">
        <TopBar />
        <main id="main">
          <Hero />
          <EarnStrip />
          <TripsSection />
          <MeetUps />
          <Trust />
        </main>
        <Footer />
      </div>
      <aside aria-label="WhatsApp">
        <FloatingWhatsApp />
      </aside>
      <OnboardingDialog />
      <CallbackDialog />
    </>
  );
}
