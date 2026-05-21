import SiteLayout from "@/components/SiteLayout";
import LicensesPage from "@/components/LicensesPage";

export const metadata = {
  title: "License Processing — Ignite RV | Kampala",
  description:
    "We handle UNEB registration, theory test, practical test, and URA driving license issuance. Start your application online today.",
};

export default function Licenses() {
  return (
    <SiteLayout>
      <LicensesPage />
    </SiteLayout>
  );
}
