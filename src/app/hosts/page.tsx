import type { Metadata } from "next";
import SiteLayout from "@/components/SiteLayout";
import HostPlans from "@/components/HostPlans";
import PageSidebarLayout from "@/components/PageSidebarLayout";
import FadeIn from "@/components/FadeIn";

export const metadata: Metadata = {
  title: "Rent Out Your Car — Host Plans & Earnings | Ignite RV Kampala",
  description:
    "Turn your car into income. Choose a host plan — free commission-only, flat monthly, fleet or fully managed — and rent your car out through the Ignite RV marketplace in Kampala.",
};

export default function HostsPage() {
  return (
    <SiteLayout>
      <div className="inner-page">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <FadeIn>
              <div className="section-label">Host Programme</div>
              <h1 className="inner-page__title">
                Your Car Can <em>Pay You</em>
              </h1>
              <p className="inner-page__sub">
                Put your car on the Ignite RV marketplace for rent. You set the rate and the
                dates — we bring the renters, handle the paperwork and send your payout. Pick
                the plan that fits how hands-on you want to be.
              </p>
            </FadeIn>
          </div>
        </div>
        <div className="inner-page__body">
          <PageSidebarLayout
            active="hosts"
            sections={[
              { href: "#host-calc", label: "Earnings calculator" },
              { href: "#host-plans", label: "Host plans" },
              { href: "#apply", label: "Apply to host" },
              { href: "#host-faq", label: "Host FAQ" },
            ]}
          >
            <HostPlans />
          </PageSidebarLayout>
        </div>
      </div>
    </SiteLayout>
  );
}
