// "use client";

// import Image from "next/image";
// import { SITE, whatsappMessage } from "@/lib/site";
// import FadeIn from "./FadeIn";
// import { IconCircleCheckFilled, IconArrowRight, IconBrandWhatsapp } from "@tabler/icons-react";

// const stats = [
//   { value: "120+", label: "Cars in stock" },
//   { value: "500+", label: "Drivers trained" },
//   { value: "8 yrs", label: "Serving Kampala" },
// ];

// const features = [
//   "Same-day test drives",
//   "Transparent pricing with no surprises",
//   "Flexible financing and trade-in support",
// ];

// export default function HomeHero() {
//   return (
//     <section className="home-hero" aria-label="Find your perfect car">
//       <div className="home-hero__glow home-hero__glow--1" aria-hidden />
//       <div className="home-hero__glow home-hero__glow--2" aria-hidden />

//       <div className="home-hero__container">
//         <div className="home-hero__inner">
//           <FadeIn>
//             <div className="hero-tag">Kampala&apos;s Premier Auto Destination</div>
//             <h1 className="home-hero__title">
//               Your next car is waiting in <em>Kampala</em>
//             </h1>
//             <p className="home-hero__sub">
//               Explore 120+ inspected cars with transparent pricing, easy financing,
//               and fast test drives from Ignite RV on Nakawa Industrial Road.
//             </p>
//           </FadeIn>

//           <FadeIn delay={80}>
//             <div className="home-hero__feature-list">
//               {features.map((feature) => (
//                 <div key={feature} className="home-hero__feature-item">
//                   <IconCircleCheckFilled size={18} className="feature-icon-check" />
//                   <span>{feature}</span>
//                 </div>
//               ))}
//             </div>
//           </FadeIn>

//           <FadeIn delay={120}>
//             <div className="home-search-cta">
//               <button
//                 type="button"
//                 className="btn-primary home-search-cta__btn"
//                 onClick={() => {
//                   const inv = document.getElementById("inventory");
//                   inv?.scrollIntoView({ behavior: "smooth" });
//                   setTimeout(() => {
//                     const input = document.querySelector<HTMLInputElement>(
//                       ".inventory-search",
//                     );
//                     input?.focus();
//                   }, 420);
//                 }}
//               >
//                 Browse inventory
//                 <IconArrowRight size={16} className="btn-arrow" />
//               </button>
//               <a
//                 href={whatsappMessage(
//                   "Hi Ignite RV, I'd like help choosing a car and financing.",
//                 )}
//                 className="btn-ghost home-search-cta__whatsapp"
//                 target="_blank"
//                 rel="noopener noreferrer"
//               >
//                 <IconBrandWhatsapp size={18} className="btn-wa-icon" />
//                 Get finance help
//               </a>
//             </div>
//           </FadeIn>

//           <FadeIn delay={200}>
//             <div className="home-hero__bottom">
//               <div className="home-hero__stats">
//                 {stats.map((s) => (
//                   <div key={s.label} className="home-hero__stat">
//                     <span className="home-hero__stat-val">{s.value}</span>
//                     <span className="home-hero__stat-label">{s.label}</span>
//                   </div>
//                 ))}
//               </div>
//               <div className="home-hero__contact">
//                 <a
//                   href={whatsappMessage("Hi Ignite RV, I'd like to find a car.")}
//                   className="hero-whatsapp-link"
//                   target="_blank"
//                   rel="noopener noreferrer"
//                 >
//                   <span className="hero-whatsapp-dot" aria-hidden />
//                   WhatsApp us
//                 </a>
//                 <span className="hero-divider" aria-hidden>
//                   ·
//                 </span>
//                 <a href={`tel:${SITE.phoneTel}`} className="hero-phone">
//                   {SITE.phoneDisplay}
//                 </a>
//                 <span className="hero-divider" aria-hidden>
//                   ·
//                 </span>
//                 <span className="hero-hours">Mon–Sat 8am–6pm</span>
//               </div>
//             </div>
//           </FadeIn>
//         </div>

//         <div className="home-hero__visual" aria-hidden>
//           <div className="home-hero__img-wrap">
//             <Image
//               src="https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=1200&q=90&auto=format&fit=crop"
//               alt="Premium vehicles at Ignite RV showroom, Kampala"
//               fill
//               priority
//               sizes="(max-width: 960px) 100vw, 50vw"
//               className="home-hero__img"
//             />
//             <div className="home-hero__img-overlay" aria-hidden />
//             <div className="home-hero__img-badge">Inspected for Kampala roads</div>
//           </div>
//         </div>
//       </div>
//     </section>
//   );
// }

"use client";

import Image from "next/image";
import { SITE, whatsappMessage } from "@/lib/site";
import FadeIn from "./FadeIn";

const stats = [
  { value: "120+", label: "Cars in stock" },
  { value: "500+", label: "Drivers trained" },
  { value: "8 yrs", label: "In Kampala" },
];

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
            <div className="home-search-cta" style={{ marginTop: "1.75rem" }}>
              <button
                type="button"
                className="btn-primary home-search-cta__btn"
                onClick={() => {
                  const inv = document.getElementById("inventory");
                  inv?.scrollIntoView({ behavior: "smooth" });
                  setTimeout(() => {
                    const input = document.querySelector<HTMLInputElement>(".inventory-search");
                    input?.focus();
                  }, 420);
                }}
              >
                Browse Inventory
                <span aria-hidden style={{ marginLeft: "0.35rem", opacity: 0.75 }}>↓</span>
              </button>
              <a
                href={whatsappMessage("Hi Ignite RV, I'd like to find a car.")}
                className="home-search-cta__whatsapp"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat with us on WhatsApp"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                WhatsApp Us
              </a>
            </div>
          </FadeIn>

          <FadeIn delay={160}>
            <div className="home-hero__bottom">
              <div className="home-hero__stats">
                {stats.map((s) => (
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
