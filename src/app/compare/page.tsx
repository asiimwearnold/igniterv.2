import type { Metadata } from "next";
import { Suspense } from "react";
import SiteLayout from "@/components/SiteLayout";
import CompareView from "@/components/CompareView";
import PageSidebarLayout from "@/components/PageSidebarLayout";

export const metadata: Metadata = {
  title: "Compare Cars & Equipment | Ignite RV",
  description: "Compare price, rates, inspection scores and specs side by side.",
};

export default function ComparePage() {
  return (
    <SiteLayout>
      <div className="inner-page">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <div className="section-label">Side by side</div>
            <h1 className="inner-page__title">
              Compare Your <em>Shortlist</em>
            </h1>
            <p className="inner-page__sub">
              Price, rental rates, inspection scores and specs at a glance.
            </p>
          </div>
        </div>
        <div className="inner-page__body">
          <PageSidebarLayout active="marketplace">
            <Suspense>
              <CompareView />
            </Suspense>
          </PageSidebarLayout>
        </div>
      </div>
    </SiteLayout>
  );
}
