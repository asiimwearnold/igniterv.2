import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SiteLayout from "@/components/SiteLayout";
import PartnerPortal from "@/components/PartnerPortal";
import { getSessionProvider } from "@/lib/provider-auth";

export const metadata: Metadata = {
  title: "Partner Portal | Ignite RV",
  description:
    "Manage your Ignite RV partner profile, track approval status and update your services.",
};

export default async function PartnerPage() {
  const provider = await getSessionProvider();
  if (!provider) redirect("/partner/login?next=/partner");

  return (
    <SiteLayout>
      <PartnerPortal provider={provider} />
    </SiteLayout>
  );
}
