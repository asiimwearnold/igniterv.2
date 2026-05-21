"use client";

import { IconBrandWhatsapp } from "@tabler/icons-react";
import { SITE, whatsappMessage } from "@/lib/site";

export default function WhatsAppFloat() {
  return (
    <a
      href={whatsappMessage("Hi Ignite RV, I'd like to enquire about your services.")}
      className="whatsapp-float"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
    >
      <IconBrandWhatsapp size={28} stroke={1.5} />
      <span className="whatsapp-float__label">Chat with us</span>
    </a>
  );
}
