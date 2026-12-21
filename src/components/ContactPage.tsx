"use client";

import {
  IconBrandWhatsapp,
  IconClock,
  IconMail,
  IconMapPin,
  IconPhone,
} from "@tabler/icons-react";
import { FormEvent, useEffect, useState } from "react";
import FormToast from "./FormToast";
import PageSidebarLayout from "./PageSidebarLayout";
import { useSubmitForm } from "@/hooks/useSubmitForm";
import type { SubmissionType } from "@/lib/types";
import { SITE, whatsappMessage } from "@/lib/site";
import FadeIn from "./FadeIn";

const interestMap: Record<string, SubmissionType> = {
  buying: "car_inquiry",
  lessons: "enrollment",
  "test-drive": "test_drive",
  financing: "financing",
  "trade-in": "trade_in",
  fleet: "fleet",
  insurance: "insurance",
  license: "license_help",
  corporate: "corporate_training",
  general: "lead",
};

const CONTACT_CHANNELS = [
  {
    icon: IconPhone,
    label: "Call us",
    value: SITE.phoneDisplay,
    href: `tel:${SITE.phoneTel}`,
    sub: "Mon – Sat, 8am – 6pm",
  },
  {
    icon: IconBrandWhatsapp,
    label: "WhatsApp",
    value: SITE.phoneDisplay,
    href: whatsappMessage("Hi Ignite RV, I'd like to enquire."),
    sub: "Fastest response",
    external: true,
  },
  {
    icon: IconMail,
    label: "Email",
    value: SITE.email,
    href: `mailto:${SITE.email}`,
    sub: "We reply within 4 hours",
  },
  {
    icon: IconMapPin,
    label: "Visit us",
    value: SITE.address,
    href: "https://maps.google.com/?q=Nakawa+Industrial+Area+Kampala",
    sub: "Mon – Sat, 8am – 6pm",
    external: true,
  },
];

export default function ContactPage() {
  const { submit, loading, toast, dismissToast } = useSubmitForm();
  const [preset, setPreset] = useState("");
  const [vehicleNote, setVehicleNote] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const service = params.get("service");
    const vehicle = params.get("vehicle");
    const reverse: Record<string, string> = {
      car_inquiry: "buying", enrollment: "lessons", test_drive: "test-drive",
      financing: "financing", trade_in: "trade-in", fleet: "fleet",
      insurance: "insurance", license_help: "license",
      corporate_training: "corporate", lead: "general",
    };
    Promise.resolve().then(() => {
      if (service && reverse[service]) setPreset(reverse[service]);
      if (vehicle) setVehicleNote(vehicle);
    });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const interest = String(data.get("interest") ?? "general");
    const type = interestMap[interest] ?? "lead";
    const message = String(data.get("message") || "");
    const ok = await submit({
      type,
      name: String(data.get("name")),
      phone: String(data.get("phone")),
      email: String(data.get("email") || "") || undefined,
      message: vehicleNote
        ? `Interested in: ${vehicleNote}${message ? `\n${message}` : ""}`
        : message || undefined,
      metadata: vehicleNote ? { vehicle: vehicleNote } : undefined,
    });
    if (ok) { form.reset(); setVehicleNote(""); }
  }

  return (
    <div className="inner-page">
      {/* Hero */}
      <div className="inner-page__hero">
        <div className="inner-page__hero-inner">
          <FadeIn>
            <div className="section-label">Get In Touch</div>
            <h1 className="inner-page__title">
              We&apos;re Here to <em>Help</em>
            </h1>
            <p className="inner-page__sub">
              Whether you&apos;re buying a car, booking a test drive, enrolling in
              driving school, or just have a question — reach out and we&apos;ll
              respond within the hour.
            </p>
          </FadeIn>
        </div>
      </div>

      <div className="inner-page__body">
        <PageSidebarLayout
          active="contact"
          sections={[
            { href: "#contact-channels", label: "Contact channels" },
            { href: "#contact-form", label: "Send a message" },
            { href: "#contact-visit", label: "Visit us" },
          ]}
        >
        {/* Channel cards */}
        <div className="contact-channels" id="contact-channels">
          {CONTACT_CHANNELS.map((ch) => (
            <a
              key={ch.label}
              href={ch.href}
              className="contact-channel-card"
              target={ch.external ? "_blank" : undefined}
              rel={ch.external ? "noopener noreferrer" : undefined}
            >
              <div className="contact-channel-card__icon">
                <ch.icon size={22} stroke={1.75} aria-hidden />
              </div>
              <div>
                <div className="contact-channel-card__label">{ch.label}</div>
                <div className="contact-channel-card__value">{ch.value}</div>
                <div className="contact-channel-card__sub">{ch.sub}</div>
              </div>
            </a>
          ))}
        </div>

        {/* Form + hours */}
        <div className="contact-layout">
          {/* Left: form */}
          <div className="school-form-card" id="contact-form">
            <h2 className="school-form-title">Send a Message</h2>
            <p className="school-form-subtitle">
              Fill in the form and an agent will call you back within the hour.
            </p>
            {toast && (
              <FormToast type={toast.type} message={toast.message} onDismiss={dismissToast} />
            )}
            <form className="enroll-form" onSubmit={handleSubmit}>
              <div className="car-modal__form-row">
                <input type="text" name="name" placeholder="Your name" required />
                <input type="tel" name="phone" placeholder="Phone number" required />
              </div>
              <input type="email" name="email" placeholder="Email (optional)" />
              <select name="interest" defaultValue={preset} required key={preset}>
                <option value="" disabled>I&apos;m interested in…</option>
                <option value="buying">Buying a car</option>
                <option value="lessons">Driving lessons</option>
                <option value="test-drive">Book a test drive</option>
                <option value="financing">Vehicle financing</option>
                <option value="trade-in">Trade-in / valuation</option>
                <option value="fleet">Fleet sales</option>
                <option value="insurance">Insurance</option>
                <option value="license">License processing</option>
                <option value="corporate">Corporate training</option>
                <option value="general">General enquiry</option>
              </select>
              {vehicleNote && (
                <p className="form-vehicle-hint">
                  Inquiring about: <strong>{vehicleNote}</strong>
                </p>
              )}
              <textarea
                name="message"
                placeholder="Your message…"
                defaultValue={vehicleNote ? `I'd like more info about the ${vehicleNote}.` : ""}
              />
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? "Sending…" : "Send Message ↗"}
              </button>
            </form>
          </div>

          {/* Right: info */}
          <div className="contact-info-col">
            <div className="contact-info-block">
              <h3>Opening Hours</h3>
              <div className="contact-hours-row">
                <IconClock size={16} aria-hidden />
                <div>
                  <p>Monday – Friday: 8:00am – 6:00pm</p>
                  <p>Saturday: 8:00am – 4:00pm</p>
                  <p>Sunday: Closed</p>
                </div>
              </div>
            </div>
            <div className="contact-info-block">
              <h3>Find Us</h3>
              <p className="contact-address">
                <IconMapPin size={16} aria-hidden />
                {SITE.address}
              </p>
              <a
                href="https://maps.google.com/?q=Nakawa+Industrial+Area+Kampala"
                className="btn-outline contact-map-btn"
                target="_blank"
                rel="noopener noreferrer"
              >
                Open in Google Maps ↗
              </a>
            </div>
            <div className="contact-info-block" id="contact-visit">
              <h3>Quick actions</h3>
              <div className="contact-quick-links">
                <a href={`tel:${SITE.phoneTel}`} className="contact-quick-link">
                  📞 Call now
                </a>
                <a
                  href={whatsappMessage("Hi Ignite RV, I'd like to enquire.")}
                  className="contact-quick-link contact-quick-link--wa"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  💬 WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
        </PageSidebarLayout>
      </div>
    </div>
  );
}
