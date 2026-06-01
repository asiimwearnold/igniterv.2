import SiteLayout from "@/components/SiteLayout";
import HomeHero from "@/components/HomeHero";
import InventorySection from "@/components/InventorySection";
import TrustBar from "@/components/TrustBar";
import Testimonials from "@/components/Testimonials";
import HomeServiceStrip from "@/components/HomeServiceStrip";
import LandingHighlights from "@/components/LandingHighlights";

export const metadata = {
  title: "Ignite RV — Kampala Car Sales, Financing & Driving School",
  description:
    "Discover 120+ inspected cars in Kampala with transparent pricing, flexible financing, and fast test drives at Ignite RV on Nakawa Industrial Road.",
};

export default function HomePage() {
  return (
    <SiteLayout>
      <HomeHero />
      <TrustBar />
      <LandingHighlights />
      <InventorySection />
      <HomeServiceStrip />
      <Testimonials />
    </SiteLayout>
  );
}
