"use client";

import { IconArrowRight } from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";
import { services } from "@/data/services";

// Top 4 revenue services get the featured treatment
const FEATURED_COUNT = 4;

export default function Services() {
  const [showAll, setShowAll] = useState(false);
  const featured = services.slice(0, FEATURED_COUNT);
  const rest = services.slice(FEATURED_COUNT);

  return (
    <section className="services" id="services">
      <div className="services-header">
        <div className="section-label">What We Do</div>
        <h2>
          Full Auto
          <br />
          Ecosystem
        </h2>
        <p className="services-intro">
          From your first lesson to your next vehicle — sales, training, financing,
          and fleet solutions under one roof in Kampala.
        </p>
      </div>

      {/* Featured 4 — large cards */}
      <div className="services-grid services-grid--featured">
        {featured.map((service) => (
          <article key={service.title} className="service-card service-card--featured">
            <div className="service-icon">
              <service.icon size={22} stroke={1.75} aria-hidden />
            </div>
            <h3>{service.title}</h3>
            <p>{service.description}</p>
            <Link
              href={
                service.inquiryType
                  ? `#contact?service=${service.inquiryType}`
                  : service.href
              }
              className="service-link"
            >
              {service.cta} <IconArrowRight size={16} aria-hidden />
            </Link>
          </article>
        ))}
      </div>

      {/* Remaining services — compact list */}
      {(showAll || rest.length > 0) && (
        <div className={`services-more${showAll ? " services-more--open" : ""}`}>
          {showAll && (
            <div className="services-grid services-grid--compact">
              {rest.map((service) => (
                <article key={service.title} className="service-card service-card--compact">
                  <div className="service-card--compact__inner">
                    <div className="service-icon service-icon--sm">
                      <service.icon size={18} stroke={1.75} aria-hidden />
                    </div>
                    <div>
                      <h3>{service.title}</h3>
                      <p>{service.description}</p>
                    </div>
                  </div>
                  <Link
                    href={
                      service.inquiryType
                        ? `#contact?service=${service.inquiryType}`
                        : service.href
                    }
                    className="service-link"
                  >
                    {service.cta} <IconArrowRight size={14} aria-hidden />
                  </Link>
                </article>
              ))}
            </div>
          )}
          <button
            type="button"
            className="services-toggle"
            onClick={() => setShowAll((v) => !v)}
            aria-expanded={showAll}
          >
            {showAll
              ? "Show fewer services ↑"
              : `+ ${rest.length} more services (fleet, insurance, trade-in…)`}
          </button>
        </div>
      )}
    </section>
  );
}
