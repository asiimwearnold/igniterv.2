import Link from "next/link";
import FadeIn from "./FadeIn";

const steps = [
  {
    num: "01",
    title: "Browse & Choose",
    desc: "Explore our inventory online or walk into our Nakawa showroom. Filter by budget, type, or condition — new and used vehicles available.",
    cta: "View inventory",
    href: "#cars",
  },
  {
    num: "02",
    title: "Talk to an Agent",
    desc: "Call, WhatsApp, or fill the form. A dedicated agent walks you through pricing, financing options, test drives, or driving school enrollment.",
    cta: "Contact us",
    href: "#contact",
  },
  {
    num: "03",
    title: "Drive with Confidence",
    desc: "Test drive your car, complete UNEB/URA steps with our full guidance, and hit Kampala roads — we stay with you after the sale too.",
    cta: "Our services",
    href: "#services",
  },
];

export default function ProcessSection() {
  return (
    <section className="process-section" id="process">
      <FadeIn>
        <div className="section-label">How It Works</div>
        <h2 className="section-title">From Browsing to the Road</h2>
        <p className="process-intro">
          Whether you&apos;re buying a car, enrolling in driving school, or processing a license — the path is simple.
        </p>
      </FadeIn>
      <div className="process-grid">
        {steps.map((step, i) => (
          <FadeIn key={step.num} delay={i * 100}>
            <article className="process-card">
              <span className="process-card__num">{step.num}</span>
              <h3>{step.title}</h3>
              <p>{step.desc}</p>
              <Link href={step.href} className="service-link" style={{ marginTop: "1.25rem" }}>
                {step.cta} →
              </Link>
            </article>
          </FadeIn>
        ))}
      </div>
    </section>
  );
}
