"use client";

import {
  IconClock,
  IconMail,
  IconMapPin,
  IconPhone,
} from "@tabler/icons-react";
import { FormEvent, useEffect, useState } from "react";
import FormToast from "./FormToast";
import { useSubmitForm } from "@/hooks/useSubmitForm";
import type { SubmissionType } from "@/lib/types";
import { SITE, whatsappMessage } from "@/lib/site";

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

export default function ContactSection() {
  const { submit, loading, toast, dismissToast } = useSubmitForm();
  const [preset, setPreset] = useState<string>("");
  const [vehicleNote, setVehicleNote] = useState<string>("");

  useEffect(() => {
    const hash = window.location.hash;
    const query = hash.includes("?") ? hash.split("?")[1] : "";
    const params = new URLSearchParams(query);
    const service = params.get("service");
    const vehicle = params.get("vehicle");
    const reverse: Record<string, string> = {
      car_inquiry: "buying",
      enrollment: "lessons",
      test_drive: "test-drive",
      financing: "financing",
      trade_in: "trade-in",
      fleet: "fleet",
      insurance: "insurance",
      license_help: "license",
      corporate_training: "corporate",
      lead: "general",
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

    if (ok) form.reset();
  }

  return (
    <section className="contact-section" id="contact">
      <div>
        <div className="section-label">Get In Touch</div>
        <h2>
          Visit or
          <br />
          Call Us
        </h2>
        <p>
          Drop by our showroom or book a test drive online. Our team is here
          Monday–Saturday, 8am to 6pm.
        </p>
        <div className="contact-info">
          <div className="contact-row">
            <IconMapPin size={18} aria-hidden />
            {SITE.address}
          </div>
          <a href={`tel:${SITE.phoneTel}`} className="contact-row contact-row--link">
            <IconPhone size={18} aria-hidden />
            {SITE.phoneDisplay}
          </a>
          <a
            href={whatsappMessage("Hi Ignite RV")}
            className="contact-row contact-row--link"
            target="_blank"
            rel="noopener noreferrer"
          >
            <IconPhone size={18} aria-hidden />
            WhatsApp: {SITE.phoneDisplay}
          </a>
          <a href={`mailto:${SITE.email}`} className="contact-row contact-row--link">
            <IconMail size={18} aria-hidden />
            {SITE.email}
          </a>
          <div className="contact-row">
            <IconClock size={18} aria-hidden />
            {SITE.hours}
          </div>
        </div>
      </div>
      <div>
        {toast && (
          <FormToast
            type={toast.type}
            message={toast.message}
            onDismiss={dismissToast}
          />
        )}
        <h3 className="contact-form-heading">Send us a message</h3>
        <form className="form-group" onSubmit={handleSubmit}>
          <div className="form-row">
            <input type="text" name="name" placeholder="Your name" required />
            <input type="tel" name="phone" placeholder="Phone number" required />
          </div>
          <input type="email" name="email" placeholder="Email (optional)" />
          <select name="interest" defaultValue={preset} required key={preset}>
            <option value="" disabled>
              I&apos;m interested in...
            </option>
            <option value="buying">Buying a car</option>
            <option value="lessons">Driving lessons</option>
            <option value="test-drive">Test drive</option>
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
            placeholder="Your message..."
            defaultValue={vehicleNote ? `I'd like more info about the ${vehicleNote}.` : ""}
          />
          <button
            type="submit"
            className="btn-primary form-submit"
            disabled={loading}
          >
            {loading ? "Sending…" : "Send Message ↗"}
          </button>
        </form>
      </div>
    </section>
  );
}
