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

export function whatsappMessage(text: string) {
  return `${SITE.whatsappUrl}?text=${encodeURIComponent(text)}`;
}
