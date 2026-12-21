import type { Metadata } from "next";
import SiteLayout from "@/components/SiteLayout";
import MarketplaceBrowser from "@/components/MarketplaceBrowser";
import FadeIn from "@/components/FadeIn";
import { getCars } from "@/lib/cars-store";
import { getEquipment } from "@/lib/equipment-store";

export const metadata: Metadata = {
  title: "Car Marketplace — Buy, Rent, Equipment & Mechanics | Ignite RV Kampala",
  description:
    "Buy or rent inspected cars, browse car equipment, book a trusted mechanic, or sell your car. The Ignite RV marketplace in Kampala.",
};

/**
 * Pre-rendered with listings so the grid paints immediately (no skeletons,
 * no client fetch waterfall). Filters and search still sync to the URL on the
 * client; the page refreshes in the background every minute.
 */
export const revalidate = 60;

export default async function MarketplacePage() {
  const [cars, equipment] = await Promise.all([getCars(), getEquipment()]);
  return (
    <SiteLayout>
      <div className="inner-page inner-page--browser">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <FadeIn>
              <div className="section-label">Ignite RV Marketplace</div>
              <h1 className="inner-page__title">
                Everything for <em>Your Car</em>
              </h1>
              <p className="inner-page__sub">
                The Amazon of Kampala motoring — buy a car, book a rental, shop
                car equipment, or have a trusted mechanic look after it.
              </p>
              <form
                action="/marketplace"
                method="get"
                className="mp-hero-search"
                role="search"
              >
                <input
                  type="search"
                  name="q"
                  className="mp-hero-search__input"
                  placeholder="Search cars, equipment and rentals…"
                  aria-label="Search the marketplace"
                />
                <button type="submit" className="mp-hero-search__btn">
                  Search
                </button>
              </form>
            </FadeIn>
          </div>
        </div>

        <div className="inner-page__body">
          <MarketplaceBrowser
            initialCars={cars}
            initialEquipment={equipment}
            department="marketplace"
          />
        </div>
      </div>
    </SiteLayout>
  );
}
