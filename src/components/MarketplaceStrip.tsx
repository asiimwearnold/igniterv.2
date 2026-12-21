import Link from "next/link";
import {
  IconArrowRight,
  IconCar,
  IconCoin,
  IconEngine,
  IconKey,
  IconTag,
  IconTool,
} from "@tabler/icons-react";

const actions = [
  {
    icon: IconCar,
    title: "Buy a car",
    desc: "New and pre-owned vehicles with transparent Kampala pricing.",
    href: "/marketplace?mode=buy",
    cta: "Browse cars",
  },
  {
    icon: IconKey,
    title: "Rent a car",
    desc: "Daily and weekly rentals with live pricing and online booking.",
    href: "/rent",
    cta: "Book a rental",
  },
  {
    icon: IconTool,
    title: "Car parts & accessories",
    desc: "Lights, bumpers, tyres, wheel caps, engine parts and more — fitted by make, model and year.",
    href: "/equipment",
    cta: "Shop parts",
  },
  {
    icon: IconEngine,
    title: "Mechanics",
    desc: "Verified garages and mobile mechanics — book a service slot online.",
    href: "/mechanics",
    cta: "Find a mechanic",
  },
  {
    icon: IconCoin,
    title: "Rent out your car",
    desc: "Earn from your car — pick a host plan, from free to fully managed.",
    href: "/hosts",
    cta: "See host plans",
  },
  {
    icon: IconTag,
    title: "Sell your car",
    desc: "List your car or equipment free — we verify and publish it.",
    href: "/sell",
    cta: "List for free",
  },
];

export default function MarketplaceStrip() {
  return (
    <section className="mp-strip" aria-label="Ignite RV marketplace">
      <div className="mp-strip__header">
        <h2>
          One Marketplace, <em>Every Way</em> to Drive
        </h2>
        <p>
          Buy, rent, equip, service and sell — or earn from your own car. All under
          one roof, backed by our Nakawa team.
        </p>
      </div>
      <div className="mp-strip__grid">
        {actions.map((action) => (
          <Link key={action.title} href={action.href} className="mp-strip-card">
            <div className="mp-strip-card__icon">
              <action.icon size={22} stroke={1.75} aria-hidden />
            </div>
            <h3>{action.title}</h3>
            <p>{action.desc}</p>
            <span className="mp-strip-card__cta">
              {action.cta} <IconArrowRight size={14} aria-hidden />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
