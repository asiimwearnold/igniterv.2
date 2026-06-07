"use client";

import Image from "next/image";
import { SITE, SITE_STATS, whatsappMessage } from "@/lib/site";
import FadeIn from "./FadeIn";

export default function HomeHero() {
  return (
    <section className="home-hero" aria-label="Find your perfect car">
      <div className="home-hero__glow home-hero__glow--1" aria-hidden />
      <div className="home-hero__glow home-hero__glow--2" aria-hidden />

      <div className="home-hero__container">
        {/* ── Left: copy + CTA ── */}
        <div className="home-hero__inner">
          <FadeIn>
            <div className="hero-tag">
              <span aria-hidden style={{ color: "var(--fire)", marginRight: "0.4rem", paddingLeft: "0.85rem" }}>●</span>
              Kampala&apos;s Premier Auto Destination
            </div>
            <h1 className="home-hero__title" style={{ marginTop: "1rem" }}>
              Find Your <em>Perfect</em><br />Car in Kampala
            </h1>
            <p className="home-hero__sub" style={{ marginTop: "1rem" }}>
              120+ new &amp; used vehicles — SUVs, sedans, trucks. Transparent
              pricing, test drives, and financing on Nakawa Industrial Road.
            </p>
          </FadeIn>

          <FadeIn delay={80}>
            <div className="hero-btns" style={{ marginTop: "1.75rem" }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const inv = document.getElementById("inventory");
                  inv?.scrollIntoView({ behavior: "smooth" });
                  setTimeout(() => {
                    const input = document.querySelector<HTMLInputElement>(".inventory-search");
                    input?.focus();
                  }, 420);
                }}
              >
                Browse Inventory ↗
              </button>
              <a
                href={whatsappMessage("Hi Ignite RV, I'd like to find a car.")}
                className="btn-outline"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat with us on WhatsApp"
              >
                WhatsApp us
              </a>
            </div>
          </FadeIn>

          <FadeIn delay={160}>
            <div className="home-hero__bottom">
              <div className="home-hero__stats">
                {SITE_STATS.map((s) => (
                  <div key={s.label} className="home-hero__stat">
                    <span className="home-hero__stat-val">{s.value}</span>
                    <span className="home-hero__stat-label">{s.label}</span>
                  </div>
                ))}
              </div>
              <div className="home-hero__contact">
                <a
                  href={whatsappMessage("Hi Ignite RV, I'd like to find a car.")}
                  className="hero-whatsapp-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="hero-whatsapp-dot" aria-hidden />
                  WhatsApp us
                </a>
                <span className="hero-divider" aria-hidden>·</span>
                <a href={`tel:${SITE.phoneTel}`} className="hero-phone">
                  {SITE.phoneDisplay}
                </a>
                <span className="hero-divider" aria-hidden>·</span>
                <span className="hero-hours">Mon–Sat 8am–6pm</span>
              </div>
            </div>
          </FadeIn>
        </div>

        {/* ── Right: hero image ── */}
        <div className="home-hero__visual" aria-hidden>
          <div className="home-hero__img-wrap">
            <Image
              src="https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=1200&q=90&auto=format&fit=crop"
              alt="Premium vehicles at Ignite RV showroom, Kampala"
              fill
              priority
              sizes="(max-width: 960px) 100vw, 50vw"
              className="home-hero__img"
            />
            <div className="home-hero__img-overlay" aria-hidden />
            <div className="home-hero__img-badge">New arrivals weekly</div>
          </div>
        </div>
      </div>
    </section>
  );
}
