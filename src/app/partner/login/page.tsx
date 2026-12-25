import type { Metadata } from "next";
import { Suspense } from "react";
import SiteLayout from "@/components/SiteLayout";
import PartnerAuthPanel from "@/components/PartnerAuthPanel";

export const metadata: Metadata = {
  title: "Partner Sign In | Ignite RV",
  description:
    "Sign in to the Ignite RV partner portal to track your application and manage your partner profile.",
};

export default function PartnerLoginPage() {
  return (
    <SiteLayout>
      <Suspense>
        <PartnerAuthPanel />
      </Suspense>
    </SiteLayout>
  );
}
