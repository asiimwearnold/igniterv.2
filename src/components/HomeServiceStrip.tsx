import Link from "next/link";
import {
  IconArrowRight,
  IconCertificate,
  IconCoin,
  IconId,
  IconSteeringWheel,
} from "@tabler/icons-react";

const items = [
  {
    icon: IconSteeringWheel,
    title: "Driving School",
    desc: "UNEB-accredited. 500+ graduates. Morning, evening & weekend classes.",
    href: "/school",
    cta: "See packages",
  },
  {
    icon: IconId,
    title: "License Processing",
    desc: "We handle UNEB registration, theory, practical, and URA issuance.",
    href: "/licenses",
    cta: "Start application",
  },
  {
    icon: IconCoin,
    title: "Financing",
    desc: "Flexible payment plans and bank partnerships. Get pre-approved today.",
    href: "/contact?service=financing",
    cta: "Apply now",
  },
  {
    icon: IconCertificate,
    title: "All Services",
    desc: "Insurance, trade-in, fleet sales, corporate training and more.",
    href: "/services",
    cta: "View all",
  },
];

export default function HomeServiceStrip() {
  return (
    <section className="home-service-strip">
      <div className="home-service-strip__header">
        <div className="section-label">More from Ignite RV</div>
        <h2>Beyond the Showroom</h2>
      </div>
      <div className="home-service-strip__grid">
        {items.map((item) => (
          <Link key={item.title} href={item.href} className="hss-card">
            <div className="hss-card__icon">
              <item.icon size={22} stroke={1.75} aria-hidden />
            </div>
            <div className="hss-card__body">
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
            </div>
            <span className="hss-card__cta">
              {item.cta} <IconArrowRight size={14} aria-hidden />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
