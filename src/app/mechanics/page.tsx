import type { Metadata } from "next";
import Link from "next/link";
import SiteLayout from "@/components/SiteLayout";
import MechanicsBrowser from "@/components/MechanicsBrowser";
import FadeIn from "@/components/FadeIn";
import { getPublicMechanics } from "@/lib/mechanics-public";

export const metadata: Metadata = {
  title: "Mechanics & Garage Services in Kampala — Book Online | Ignite RV",
  description:
    "Find trusted mechanics and garages in Kampala. Compare ratings, see from-prices, and book full service, diagnostics, brakes, tyres, electrical, bodywork and car wash slots online.",
};

/** Pre-rendered with the live directory; refreshes in the background every minute. */
export const revalidate = 60;

export default async function MechanicsPage() {
  const mechanics = await getPublicMechanics();
  return (
    <SiteLayout>
      <div className="inner-page inner-page--browser">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <FadeIn>
              <div className="section-label">Mechanics &amp; Garage</div>
              <h1 className="inner-page__title">
                A Mechanic You Can <em>Trust</em>
              </h1>
              <p className="inner-page__sub">
                Verified garages and mobile mechanics across Kampala — compare
                ratings, pick a service and book a slot online. You pay the
                garage after the work.
              </p>
            </FadeIn>
          </div>
        </div>
        <div className="inner-page__body">
          <div className="partner-banner">
            <div>
              <strong>Run a garage or mobile mechanic service?</strong>
              <span>
                Create a partner account — once our team approves it, your
                garage appears in this directory.
              </span>
            </div>
            <Link href="/partners?kind=mechanic#partner-apply" className="btn-outline">
              List your garage ↗
            </Link>
          </div>
          <MechanicsBrowser initialMechanics={mechanics} />
        </div>
      </div>
    </SiteLayout>
  );
}
