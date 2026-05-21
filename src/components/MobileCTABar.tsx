"use client";

import Link from "next/link";
import { IconBrandWhatsapp, IconPhone } from "@tabler/icons-react";
import { SITE, whatsappMessage } from "@/lib/site";
import { useEffect, useState } from "react";

export default function MobileCTABar() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function onScroll() {
      setVisible(window.scrollY > window.innerHeight * 0.6);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={`mobile-cta-bar${visible ? " mobile-cta-bar--visible" : ""}`}
      aria-hidden={!visible}
      role="toolbar"
      aria-label="Quick contact actions"
    >
      <a
        href={`tel:${SITE.phoneTel}`}
        className="mobile-cta-bar__btn mobile-cta-bar__btn--call"
        aria-label={`Call ${SITE.phoneDisplay}`}
      >
        <IconPhone size={16} stroke={2} aria-hidden />
        Call
      </a>
      <Link
        href="/contact"
        className="mobile-cta-bar__btn mobile-cta-bar__btn--book"
      >
        Book Now
      </Link>
      <a
        href={whatsappMessage("Hi Ignite RV, I'd like to enquire.")}
        className="mobile-cta-bar__btn mobile-cta-bar__btn--wa"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
      >
        <IconBrandWhatsapp size={16} stroke={2} aria-hidden />
        WhatsApp
      </a>
    </div>
  );
}
