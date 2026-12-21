import type { Metadata } from "next";
import Link from "next/link";
import SiteLayout from "@/components/SiteLayout";
import RetryButton from "@/components/RetryButton";

export const metadata: Metadata = {
  title: "You're Offline | Ignite RV",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <SiteLayout>
      <div className="inner-page">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <div className="section-label">No Connection</div>
            <h1 className="inner-page__title">
              You&apos;re <em>Offline</em>
            </h1>
            <p className="inner-page__sub">
              Check your data or Wi-Fi connection and try again. Pages you
              visited recently can still open from the app&apos;s cache.
            </p>
          </div>
        </div>
        <div className="inner-page__body">
          <div className="pwa-offline-links">
            <RetryButton />
            <Link href="/marketplace">Browse the marketplace</Link>
            <Link href="/equipment">Shop parts</Link>
            <Link href="/rent">Rent a car</Link>
            <Link href="/sell">Sell your car</Link>
            <Link href="/hosts">Host plans</Link>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
