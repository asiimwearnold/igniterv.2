import SiteLayout from "@/components/SiteLayout";
import ServicesPage from "@/components/ServicesPage";

export const metadata = {
  title: "Services — Ignite RV | Kampala",
  description:
    "Car sales, driving school, financing, insurance, fleet sales, trade-in, license processing and more — all under one roof at Ignite RV, Kampala.",
};

export default function Services() {
  return (
    <SiteLayout>
      <ServicesPage />
    </SiteLayout>
  );
}
