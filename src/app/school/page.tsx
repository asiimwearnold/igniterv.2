import SiteLayout from "@/components/SiteLayout";
import SchoolPage from "@/components/SchoolPage";

export const metadata = {
  title: "Driving School — Ignite RV | Kampala",
  description:
    "UNEB-accredited driving school in Kampala. Beginner to advanced courses, theory and practical on real roads. Enroll online today.",
};

export default function School() {
  return (
    <SiteLayout>
      <SchoolPage />
    </SiteLayout>
  );
}
