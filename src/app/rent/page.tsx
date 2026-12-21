import type { Metadata } from "next";
import SiteLayout from "@/components/SiteLayout";
import MarketplaceBrowser from "@/components/MarketplaceBrowser";
import FadeIn from "@/components/FadeIn";
import { getCars } from "@/lib/cars-store";
import { getEquipment } from "@/lib/equipment-store";

export const metadata: Metadata = {
  title: "Rent a Car in Kampala — Daily & Weekly Rentals | Ignite RV",
  description:
    "Rent a car in Kampala with transparent daily and weekly rates. Book online with instant price estimates, flexible pick-up, and no hidden fees.",
};

/** Pre-rendered with live rentals; refreshes in the background every minute. */
export const revalidate = 60;

export default async function RentPage() {
  const [cars, equipment] = await Promise.all([getCars(), getEquipment()]);
  return (
    <SiteLayout>
      <div className="inner-page inner-page--browser">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <FadeIn>
              <div className="section-label">Car Rental</div>
              <h1 className="inner-page__title">
                Rent a Car, <em>Booked</em> in Minutes
              </h1>
              <p className="inner-page__sub">
                Pick your dates and see the total instantly. Daily and weekly
                rates include our Kampala support team — pick up at our Nakawa
                showroom or arrange delivery.
              </p>
            </FadeIn>
          </div>
        </div>
        <div className="inner-page__body">
          <MarketplaceBrowser
            initialView="rent"
            locked
            initialCars={cars}
            initialEquipment={equipment}
            department="rent"
          />
        </div>
      </div>
    </SiteLayout>
  );
}
