import {
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandWhatsapp,
  IconMail,
  IconMapPin,
  IconPhone,
} from "@tabler/icons-react";
import Link from "next/link";
import InstallAppButton from "@/components/InstallAppButton";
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
        <div className="footer-premium__col footer-premium__col--links">
          <h4>Quick links</h4>
          <Link href="/marketplace">Marketplace</Link>
          <Link href="/rent">Rent a Car</Link>
          <Link href="/bikes">Bikes &amp; Motorcycles</Link>
          <Link href="/hosts">Rent Out Your Car</Link>
          <Link href="/equipment">Car Parts &amp; Accessories</Link>
          <Link href="/mechanics">Mechanics</Link>
          <Link href="/sell">Sell Your Car</Link>
          <Link href="/services">Services</Link>
          <Link href="/school">Driving School</Link>
          <Link href="/licenses">License Processing</Link>
          <Link href="/partners">Become a Partner</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Use</Link>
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
        <span style={{ display: "inline-flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
          <InstallAppButton />
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/partner/login">Partner login</Link>
          <Link href="/dashboard/login">Staff login</Link>
        </span>
      </div>
    </footer>
  );
}
