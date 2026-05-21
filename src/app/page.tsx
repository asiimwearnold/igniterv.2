import SiteLayout from "@/components/SiteLayout";
import HomeHero from "@/components/HomeHero";
import InventorySection from "@/components/InventorySection";
import TrustBar from "@/components/TrustBar";
import Testimonials from "@/components/Testimonials";
import HomeServiceStrip from "@/components/HomeServiceStrip";

export const metadata = {
  title: "Ignite RV — Car Inventory | Kampala",
  description:
    "Browse 120+ new and used vehicles in Kampala. Filter by type, budget, and condition. Book a test drive instantly at Ignite RV, Nakawa Industrial Road.",
};

export default function HomePage() {
  return (
    <SiteLayout>
      <HomeHero />
      <TrustBar />
      <InventorySection />
      <HomeServiceStrip />
      <Testimonials />
    </SiteLayout>
  );
}
