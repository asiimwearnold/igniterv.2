import { contactWhatsAppHref } from "@/lib/site";

/** Phone number with Call + WhatsApp actions (staff reaching a customer). */
export default function PhoneContact({
  phone,
  name,
}: {
  phone: string;
  name?: string;
}) {
  const wa = contactWhatsAppHref(phone, name ? `Hi ${name}, this is Ignite RV.` : undefined);
  return (
    <span className="phone-contact">
      <a href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a>
      {wa && (
        <a
          href={wa}
          className="phone-contact__wa"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`WhatsApp ${name ?? phone}`}
        >
          WhatsApp
        </a>
      )}
    </span>
  );
}
