import type { Metadata } from "next";
import Link from "next/link";
import SiteLayout from "@/components/SiteLayout";
import MarketplaceBrowser from "@/components/MarketplaceBrowser";
import FadeIn from "@/components/FadeIn";
import { getEquipment } from "@/lib/equipment-store";

export const metadata: Metadata = {
  title: "Car Parts & Accessories Store — Buy Parts for Your Car | Ignite RV",
  description:
    "Shop car parts and accessories in Kampala — headlights, bumpers, grilles, tyres, wheel caps, engine parts, mirrors and more. Every part lists the car make, model, year and import date. Buy in store or request delivery.",
};

/** Pre-rendered with live stock; refreshes in the background every minute. */
export const revalidate = 60;

export default async function EquipmentPage() {
  const equipment = await getEquipment();
  return (
    <SiteLayout>
      <div className="inner-page inner-page--browser">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <FadeIn>
              <div className="section-label">Parts &amp; Accessories Store</div>
              <h1 className="inner-page__title">
                Car Parts &amp; <em>Accessories</em>
              </h1>
              <p className="inner-page__sub">
                Exterior trim, car lights, bumpers, tyres, wheel caps, engine
                parts and more — each one listed with the car make, model, model
                year and import date it fits. Order in store or request delivery
                from Nakawa.
              </p>
            </FadeIn>
          </div>
        </div>
        <div className="inner-page__body">
          <div className="partner-banner">
            <div>
              <strong>Sell parts or accessories?</strong>
              <span>
                Apply as an equipment reseller — approved partners list stock
                with our team at Nakawa.
              </span>
            </div>
            <Link href="/partners?kind=equipment_reseller#partner-apply" className="btn-outline">
              Become a reseller partner ↗
            </Link>
          </div>
          <MarketplaceBrowser
            initialView="equipment"
            locked
            initialEquipment={equipment}
            department="equipment"
          />
        </div>
      </div>
    </SiteLayout>
  );
}
