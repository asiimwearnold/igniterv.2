import { IconArrowRight } from "@tabler/icons-react";
import Link from "next/link";
import { services } from "@/data/services";
import FadeIn from "./FadeIn";
import PageSidebarLayout from "./PageSidebarLayout";

export default function ServicesPage() {
  return (
    <div className="inner-page">
      {/* Page header */}
      <div className="inner-page__hero">
        <div className="inner-page__hero-inner">
          <FadeIn>
            <div className="section-label">What We Offer</div>
            <h1 className="inner-page__title">
              Full Auto <em>Ecosystem</em>
            </h1>
            <p className="inner-page__sub">
              From your first driving lesson to your next vehicle — sales, training,
              financing, and fleet solutions under one roof in Kampala.
            </p>
          </FadeIn>
        </div>
      </div>

      {/* Services grid */}
      <div className="inner-page__body">
        <PageSidebarLayout
          active="services"
          sections={[
            { href: "#services", label: "All services" },
            { href: "#services-cta", label: "Talk to an agent" },
          ]}
        >
        <div className="services-full-grid" id="services">
          {services.map((service, i) => (
            <FadeIn key={service.title} delay={i * 40}>
              <article className="service-full-card">
                <div className="service-icon service-icon--lg">
                  <service.icon size={26} stroke={1.75} aria-hidden />
                </div>
                <div className="service-full-card__body">
                  <h2>{service.title}</h2>
                  <p>{service.description}</p>
                </div>
                <Link
                  href={
                    service.inquiryType
                      ? `/contact?service=${service.inquiryType}`
                      : service.href
                  }
                  className="service-link"
                >
                  {service.cta} <IconArrowRight size={15} aria-hidden />
                </Link>
              </article>
            </FadeIn>
          ))}
        </div>

        {/* CTA band */}
        <div className="services-cta-band" id="services-cta">
          <div>
            <h3>Not sure where to start?</h3>
            <p>Talk to one of our agents — we&apos;ll point you in the right direction.</p>
          </div>
          <Link href="/contact" className="btn-primary">
            Contact Us ↗
          </Link>
        </div>
        </PageSidebarLayout>
      </div>
    </div>
  );
}
