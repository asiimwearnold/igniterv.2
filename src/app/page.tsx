import SiteLayout from "@/components/SiteLayout";
import HomeHero from "@/components/HomeHero";
import TrustBar from "@/components/TrustBar";
import MarketplaceStrip from "@/components/MarketplaceStrip";
import InventorySection from "@/components/InventorySection";
import HomeServiceStrip from "@/components/HomeServiceStrip";
import ProcessSection from "@/components/ProcessSection";
import Testimonials from "@/components/Testimonials";
import ContactSection from "@/components/ContactSection";
import { getCars } from "@/lib/cars-store";

export const metadata = {
  title: "Ignite RV — Buy, Rent & Sell Cars, Parts & Accessories in Kampala",
  description:
    "Kampala's car marketplace: buy or rent inspected cars, shop car parts and accessories, book rentals online, and sell your car free. Financing, driving school and licenses at Ignite RV on Nakawa Industrial Road.",
};

/** Pre-rendered with live inventory; refreshes in the background every minute. */
export const revalidate = 60;

export default async function HomePage() {
  const cars = await getCars();
  return (
    <SiteLayout>
      <HomeHero />
      <TrustBar />
      <MarketplaceStrip />
      <InventorySection initialCars={cars} />
      <HomeServiceStrip />
      <ProcessSection />
      <Testimonials />
      <ContactSection />
    </SiteLayout>
  );
}
