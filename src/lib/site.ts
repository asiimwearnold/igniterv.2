export const SITE = {
  name: "Ignite RV",
  phone: "+256 772 436 362",
  phoneTel: "+256772436362",
  phoneDisplay: "+256 772 436 362",
  whatsapp: "256772436362",
  whatsappUrl: "https://wa.me/256772436362",
  email: "hello@igniterv.co.ug",
  address: "Plot 14, Nakawa Industrial Area, Kampala",
  hours: "Mon – Sat, 8:00am – 6:00pm",
} as const;

export const SITE_STATS = [
  { value: "120+", label: "Cars in stock" },
  { value: "500+", label: "Drivers trained" },
  { value: "8 yrs", label: "In Kampala" },
] as const;

export function whatsappMessage(text: string) {
  return `${SITE.whatsappUrl}?text=${encodeURIComponent(text)}`;
}

/**
 * WhatsApp deep link to any phone number (staff reaching a customer/seller).
 * Local 0-prefixed numbers are normalised to +256.
 */
export function contactWhatsAppHref(phone: string, text?: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 9) return null;
  const number = digits.startsWith("0") ? `256${digits.slice(1)}` : digits;
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${number}${query}`;
}
