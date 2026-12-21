import type { Metadata } from "next";
import SiteLayout from "@/components/SiteLayout";
import CheckoutView from "@/components/CheckoutView";
import PageSidebarLayout from "@/components/PageSidebarLayout";

export const metadata: Metadata = {
  title: "Checkout — Ignite RV",
  description: "Confirm your equipment order details for pick-up or delivery.",
};

export default function CheckoutPage() {
  return (
    <SiteLayout>
      <div className="inner-page">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <div className="section-label">Checkout</div>
            <h1 className="inner-page__title">
              Confirm Your <em>Order</em>
            </h1>
            <p className="inner-page__sub">
              Tell us how and where you want your gear — our team confirms stock and total
              by phone.
            </p>
          </div>
        </div>
        <div className="inner-page__body">
          <PageSidebarLayout active="equipment">
            <CheckoutView />
          </PageSidebarLayout>
        </div>
      </div>
    </SiteLayout>
  );
}
