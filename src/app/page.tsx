import SiteLayout from "@/components/SiteLayout";
import HomeHero from "@/components/HomeHero";
import TrustBar from "@/components/TrustBar";
import InventorySection from "@/components/InventorySection";
import HomeServiceStrip from "@/components/HomeServiceStrip";
import ProcessSection from "@/components/ProcessSection";
import Testimonials from "@/components/Testimonials";
import ContactSection from "@/components/ContactSection";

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
      <InventorySection />
      <HomeServiceStrip />
      <ProcessSection />
      <Testimonials />
      <ContactSection />
    </SiteLayout>
  );
}
