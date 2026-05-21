import Image from "next/image";
import Link from "next/link";
import { SITE, whatsappMessage } from "@/lib/site";
import FadeIn from "./FadeIn";

const stats = [
  { value: "120+", label: "Cars in stock" },
  { value: "500+", label: "Licensed drivers" },
  { value: "8 yrs", label: "In business" },
];

export default function Hero() {
  return (
    <section className="hero">
      <div className="hero__glow hero__glow--1" aria-hidden />
      <div className="hero__glow hero__glow--2" aria-hidden />
      <div className="hero__grid">
        <div className="hero__content">
          <FadeIn>
            <div className="hero-tag">Kampala&apos;s Premier Auto Destination</div>
            <h1>
              Drive Your <em>Next</em>
              <br />
              Chapter
            </h1>
            <p>
              Premium vehicles, UNEB-accredited driving school, and full license
              support — one trusted destination on Nakawa Industrial Road.
            </p>
            <div className="hero-btns">
              <Link href="#cars" className="btn-primary btn-primary--lg">
                Browse Inventory
              </Link>
              <Link href="#school" className="btn-outline btn-outline--school">
                Driving School
              </Link>
            </div>
            <div className="hero-secondary-actions">
              <a
                href={whatsappMessage("Hi, I'd like to speak with Ignite RV.")}
                className="hero-whatsapp-link"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="hero-whatsapp-dot" aria-hidden />
                WhatsApp us now
              </a>
              <span className="hero-divider" aria-hidden>·</span>
              <a href={`tel:${SITE.phoneTel}`} className="hero-phone">
                {SITE.phoneDisplay}
              </a>
              <span className="hero-divider" aria-hidden>·</span>
              <span className="hero-hours">Mon – Sat 8am – 6pm</span>
            </div>
          </FadeIn>
          <div className="hero-stats">
            {stats.map((stat, i) => (
              <FadeIn key={stat.label} delay={i * 80}>
                <div>
                  <div className="stat-num">{stat.value}</div>
                  <div className="stat-label">{stat.label}</div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
        <FadeIn delay={150} className="hero__visual">
          <div className="hero__image-wrap">
            <Image
              src="https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=1200&q=90&auto=format&fit=crop"
              alt="Premium vehicle at Ignite RV showroom"
              fill
              priority
              sizes="(max-width: 900px) 100vw, 50vw"
              className="hero__image"
            />
            <div className="hero__image-badge">New arrivals weekly</div>
            <Link href="#cars" className="hero__image-cta" aria-label="Browse inventory">
              View inventory →
            </Link>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
