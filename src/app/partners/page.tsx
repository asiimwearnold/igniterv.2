import type { Metadata } from "next";
import SiteLayout from "@/components/SiteLayout";
import PartnerJoin from "@/components/PartnerJoin";
import PageSidebarLayout from "@/components/PageSidebarLayout";
import FadeIn from "@/components/FadeIn";
import { getApprovedProviders } from "@/lib/providers-store";
import { providerKinds, type ProviderKind } from "@/lib/types";

export const metadata: Metadata = {
  title: "Become a Partner — Mechanics, Equipment Resellers & Instructors | Ignite RV",
  description:
    "Join the Ignite RV partner platform. Mechanics and garages, equipment resellers and driving instructors create a partner account, get verified and go live on Uganda's car marketplace.",
};

export default async function PartnersPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const [approvedPartners, { kind }] = await Promise.all([
    getApprovedProviders(),
    searchParams,
  ]);
  // Directory banners deep-link the right partner type:
  // /mechanics → ?kind=mechanic, /equipment → ?kind=equipment_reseller.
  const initialKind = (providerKinds as string[]).includes(kind ?? "")
    ? (kind as ProviderKind)
    : undefined;
  return (
    <SiteLayout>
      <div className="inner-page">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <FadeIn>
              <div className="section-label">Partner Platform</div>
              <h1 className="inner-page__title">
                Grow With <em>Ignite RV</em>
              </h1>
              <p className="inner-page__sub">
                Mechanics, equipment resellers and driving instructors — create
                your partner account, get verified by our team and reach drivers
                across Kampala. Approval usually takes one business day.
              </p>
            </FadeIn>
          </div>
        </div>
        <div className="inner-page__body">
          <PageSidebarLayout
            active="partners"
            sections={[
              { href: "#who-can-join", label: "Who can join" },
              { href: "#partner-apply", label: "Create partner account" },
              { href: "#approved-partners", label: "Approved partners" },
            ]}
          >
            <PartnerJoin initialPartners={approvedPartners} initialKind={initialKind} />
          </PageSidebarLayout>
        </div>
      </div>
    </SiteLayout>
  );
}
