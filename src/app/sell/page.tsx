import type { Metadata } from "next";
import SiteLayout from "@/components/SiteLayout";
import SellPage from "@/components/SellPage";
import { isCardPaymentsEnabled } from "@/lib/payments";

export const metadata: Metadata = {
  title: "Sell Your Car, Parts or Accessories | Ignite RV Marketplace",
  description:
    "List your car, parts or accessories for sale on the Ignite RV marketplace in Kampala. Free listing, verified buyers, and optional rental earnings on cars.",
};

export default function SellRoute() {
  return (
    <SiteLayout>
      <SellPage cardEnabled={isCardPaymentsEnabled()} />
    </SiteLayout>
  );
}
