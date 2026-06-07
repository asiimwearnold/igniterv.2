import {
  IconShieldCheck,
  IconSteeringWheel,
  IconCoin,
  IconMapPin,
} from "@tabler/icons-react";

const cards = [
  {
    icon: IconSteeringWheel,
    title: "Test drive today",
    description: "Reserve a car, visit our Nakawa showroom, and drive away with confidence.",
  },
  {
    icon: IconCoin,
    title: "Flexible financing",
    description: "Tailored payment plans, bank partners, and easy approvals for every budget.",
  },
  {
    icon: IconShieldCheck,
    title: "Inspected vehicles",
    description: "Every car is inspected, priced clearly, and ready for Kampala roads.",
  },
  {
    icon: IconMapPin,
    title: "One trusted location",
    description: "Central Kampala support for sales, training, licenses, and service.",
  },
];

export default function LandingHighlights() {
  return (
    <section className="landing-highlights" aria-labelledby="landing-highlights-title">
      <div className="landing-highlights__intro">
        <div className="section-label">Why customers choose Ignite RV</div>
        <h2 id="landing-highlights-title">More than cars — a full driving experience</h2>
        <p>
          We make buying, financing, and licensing easier with a single local team
          that handles everything from showroom selection to UNEB support.
        </p>
      </div>

      <div className="landing-highlights__grid">
        {cards.map((card) => (
          <article key={card.title} className="lh-card">
            <div className="lh-card__icon">
              <card.icon size={20} stroke={1.75} aria-hidden />
            </div>
            <div>
              <h3>{card.title}</h3>
              <p>{card.description}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
