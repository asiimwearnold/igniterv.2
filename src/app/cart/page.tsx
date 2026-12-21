import type { Metadata } from "next";
import SiteLayout from "@/components/SiteLayout";
import CartView from "@/components/CartView";
import PageSidebarLayout from "@/components/PageSidebarLayout";

export const metadata: Metadata = {
  title: "Cart — Ignite RV",
  description: "Your car equipment cart at Ignite RV.",
};

export default function CartPage() {
  return (
    <SiteLayout>
      <div className="inner-page">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <div className="section-label">Your cart</div>
            <h1 className="inner-page__title">
              Review Your <em>Gear</em>
            </h1>
            <p className="inner-page__sub">
              Equipment orders are confirmed by our team before collection or delivery.
            </p>
          </div>
        </div>
        <div className="inner-page__body">
          <PageSidebarLayout active="equipment">
            <CartView />
          </PageSidebarLayout>
        </div>
      </div>
    </SiteLayout>
  );
}
