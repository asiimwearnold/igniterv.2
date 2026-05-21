import {
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandWhatsapp,
  IconMail,
  IconMapPin,
  IconPhone,
} from "@tabler/icons-react";
import Link from "next/link";
import { SITE, whatsappMessage } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="footer-premium">
      <div className="footer-premium__grid">
        <div>
          <div className="footer-logo">
            IGNITE <span>RV</span>
          </div>
          <p className="footer-premium__tagline">
            Kampala&apos;s trusted partner for car sales, driving school, and license processing.
          </p>
        </div>
        <div>
          <h4>Contact</h4>
          <a href={`tel:${SITE.phoneTel}`} className="footer-link">
            <IconPhone size={16} aria-hidden /> {SITE.phoneDisplay}
          </a>
          <a
            href={whatsappMessage("Hello Ignite RV")}
            className="footer-link"
            target="_blank"
            rel="noopener noreferrer"
          >
            <IconBrandWhatsapp size={16} aria-hidden /> WhatsApp
          </a>
          <a href={`mailto:${SITE.email}`} className="footer-link">
            <IconMail size={16} aria-hidden /> {SITE.email}
          </a>
          <span className="footer-link">
            <IconMapPin size={16} aria-hidden /> {SITE.address}
          </span>
        </div>
        <div>
          <h4>Quick links</h4>
          <Link href="/">Inventory</Link>
          <Link href="/services">Services</Link>
          <Link href="/school">Driving School</Link>
          <Link href="/licenses">License Processing</Link>
          <Link href="/contact">Contact</Link>
        </div>
        <div>
          <h4>Follow</h4>
          <div className="footer-social">
            <a href="https://instagram.com" aria-label="Instagram" target="_blank" rel="noopener noreferrer">
              <IconBrandInstagram size={20} />
            </a>
            <a href={SITE.whatsappUrl} aria-label="WhatsApp" target="_blank" rel="noopener noreferrer">
              <IconBrandWhatsapp size={20} />
            </a>
            <a href="https://facebook.com" aria-label="Facebook" target="_blank" rel="noopener noreferrer">
              <IconBrandFacebook size={20} />
            </a>
          </div>
        </div>
      </div>
      <div className="footer-premium__bottom">
        <p>© {new Date().getFullYear()} Ignite RV. All rights reserved. Kampala, Uganda.</p>
        <Link href="/dashboard/login">Staff login</Link>
      </div>
    </footer>
  );
}
