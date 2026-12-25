import type { Metadata } from "next";
import SiteLayout from "@/components/SiteLayout";
import MarketplaceBrowser from "@/components/MarketplaceBrowser";
import FadeIn from "@/components/FadeIn";
import { getCars } from "@/lib/cars-store";
import { getEquipment } from "@/lib/equipment-store";

export const metadata: Metadata = {
  title: "Bikes & Motorcycles in Kampala — Buy or Rent | Ignite RV",
  description:
    "Buy or rent a motorcycle in Kampala with transparent pricing. Commuters and sport bikes, daily rental rates, and instant price estimates.",
};

/** Pre-rendered with live bike listings; refreshes in the background every minute. */
export const revalidate = 60;

export default async function BikesPage() {
  const [cars, equipment] = await Promise.all([getCars(), getEquipment()]);
  return (
    <SiteLayout>
      <div className="inner-page inner-page--browser">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <FadeIn>
              <div className="section-label">Motorcycles</div>
              <h1 className="inner-page__title">
                Bikes, <em>Built</em> for the Road
              </h1>
              <p className="inner-page__sub">
                Buy or rent a motorcycle with transparent pricing. Commuters and
                sport bikes, daily and weekly rental rates, and instant estimates
                — pick up at our Nakawa showroom or arrange delivery.
              </p>
            </FadeIn>
          </div>
        </div>
        <div className="inner-page__body">
          <MarketplaceBrowser
            initialView="all"
            initialCategory="bike"
            initialCars={cars}
            initialEquipment={equipment}
            department="bikes"
          />
        </div>
      </div>
    </SiteLayout>
  );
}
