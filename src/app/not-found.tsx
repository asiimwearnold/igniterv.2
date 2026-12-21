import Link from "next/link";
import SiteLayout from "@/components/SiteLayout";

// Root 404: unmatched URLs render inside the site shell (app bar, drawer,
// bottom tab bar on phones) so a dead link never strands the visitor.
export default function NotFound() {
  return (
    <SiteLayout>
      <div className="inner-page">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <div className="section-label">404</div>
            <h1 className="inner-page__title">
              Page <em>not found</em>
            </h1>
            <p className="inner-page__sub">
              This link may be out of date or the page has moved.
            </p>
          </div>
        </div>
        <div className="inner-page__body">
          <div className="pwa-offline-links">
            <Link href="/marketplace">Browse the marketplace</Link>
            <Link href="/equipment">Shop parts</Link>
            <Link href="/rent">Rent a car</Link>
            <Link href="/sell">Sell your car</Link>
            <Link href="/account">Your account</Link>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
