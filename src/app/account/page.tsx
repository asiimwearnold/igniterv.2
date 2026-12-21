import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SiteLayout from "@/components/SiteLayout";
import AccountDashboard from "@/components/AccountDashboard";
import { getSessionCustomer } from "@/lib/customer-auth";
import { toPublicCustomer } from "@/lib/customers-store";

export const metadata: Metadata = {
  title: "My Account — Ignite RV",
  description:
    "Your orders, bookings, school enrolments, licence applications, sell requests and saved items at Ignite RV.",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const customer = await getSessionCustomer();
  if (!customer) redirect("/login?next=/account");

  const { tab } = await searchParams;
  return (
    <SiteLayout>
      <AccountDashboard customer={toPublicCustomer(customer)} initialTab={tab} />
    </SiteLayout>
  );
}
