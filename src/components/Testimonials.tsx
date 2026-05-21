import FadeIn from "./FadeIn";

const testimonials = [
  {
    quote:
      "Bought my Premio here — honest pricing and they handled registration within a week. No hidden costs, no stress.",
    name: "Sarah N.",
    role: "Car Buyer",
    initials: "SN",
    stars: 5,
  },
  {
    quote:
      "Passed my driving test first try. The instructors know Kampala traffic inside out and the theory prep was excellent.",
    name: "James O.",
    role: "Driving School Graduate",
    initials: "JO",
    stars: 5,
  },
  {
    quote:
      "We fitted our NGO fleet of 6 Hiluxes on schedule and under budget. Professional from quote to delivery.",
    name: "David M.",
    role: "Fleet Client — NGO",
    initials: "DM",
    stars: 5,
  },
];

function Stars({ count }: { count: number }) {
  return (
    <div className="testimonial-stars" aria-label={`${count} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className={i < count ? "star star--filled" : "star"} aria-hidden>
          ★
        </span>
      ))}
    </div>
  );
}

export default function Testimonials() {
  return (
    <section className="testimonials" id="testimonials">
      <FadeIn>
        <div className="section-label">What Clients Say</div>
        <h2>Trusted on Kampala Roads</h2>
        <p className="testimonials-sub">
          Real feedback from car buyers, driving school graduates, and fleet clients.
        </p>
      </FadeIn>
      <div className="testimonials-grid">
        {testimonials.map((t, i) => (
          <FadeIn key={t.name} delay={i * 80}>
            <blockquote className="testimonial-card">
              <Stars count={t.stars} />
              <p>&ldquo;{t.quote}&rdquo;</p>
              <footer>
                <div className="testimonial-avatar" aria-hidden>
                  {t.initials}
                </div>
                <div>
                  <strong>{t.name}</strong>
                  <span>{t.role}</span>
                </div>
              </footer>
            </blockquote>
          </FadeIn>
        ))}
      </div>
    </section>
  );
}
