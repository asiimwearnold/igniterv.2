import SiteLayout from "@/components/SiteLayout";
import ContactPage from "@/components/ContactPage";

export const metadata = {
  title: "Contact Us — Ignite RV | Kampala",
  description:
    "Get in touch with Ignite RV. Book a test drive, inquire about a vehicle, enroll in driving school, or visit our showroom on Nakawa Industrial Road.",
};

export default function Contact() {
  return (
    <SiteLayout>
      <ContactPage />
    </SiteLayout>
  );
}
