"use client";

import { FormEvent, useState } from "react";
import {
  IconCheck,
  IconFileText,
  IconId,
  IconSchool,
} from "@tabler/icons-react";
import FadeIn from "./FadeIn";
import FormToast from "./FormToast";

const UG_STEPS = [
  { key: "uneb", label: "UNEB Registration", icon: IconSchool },
  { key: "theory", label: "Theory Test", icon: IconFileText },
  { key: "practical", label: "Practical Test", icon: IconCheck },
  { key: "ura", label: "URA License Issuance", icon: IconId },
];

export default function LicenseSection() {
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [trackingId, setTrackingId] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setToast(null);
    const form = e.currentTarget;
    const data = new FormData(form);

    try {
      const res = await fetch("/api/license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          phone: data.get("phone"),
          email: data.get("email") || "",
          nationalId: data.get("nationalId") || "",
          licenseType: data.get("licenseType"),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed");
      setTrackingId(json.id);
      setToast({
        type: "success",
        message: "Application submitted! Our team will guide you through UNEB & URA.",
      });
      form.reset();
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Submission failed",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="license-section" id="license">
      <div className="license-section__grid">
        <FadeIn>
          <div className="section-label">License Processing</div>
          <h2 className="section-title">
            UNEB & URA
            <br />
            <em>Made Simple</em>
          </h2>
          <p className="license-section__desc">
            We track your application from document check through UNEB learner permit,
            theory and practical tests, to URA driving license issuance — all in one place.
          </p>
          <ul className="license-pipeline">
            {UG_STEPS.map((step) => (
              <li key={step.key}>
                <step.icon size={18} aria-hidden />
                {step.label}
              </li>
            ))}
          </ul>
        </FadeIn>

        <FadeIn delay={120}>
          <div className="license-form-card">
            <h3>Start your application</h3>
            {toast && (
              <FormToast
                type={toast.type}
                message={toast.message}
                onDismiss={() => setToast(null)}
              />
            )}
            {trackingId && (
              <p className="license-tracking">
                Tracking ref: <code>{trackingId.slice(0, 8).toUpperCase()}</code>
              </p>
            )}
            <form className="form-group" onSubmit={handleSubmit}>
              <input type="text" name="name" placeholder="Full legal name" required />
              <input type="tel" name="phone" placeholder="Phone number" required />
              <input type="email" name="email" placeholder="Email (optional)" />
              <input type="text" name="nationalId" placeholder="National ID / NIN" />
              <select name="licenseType" defaultValue="learner" required>
                <option value="learner">Learner Permit (new)</option>
                <option value="provisional">Provisional License</option>
                <option value="full">Full Driving License</option>
                <option value="renewal">License Renewal</option>
              </select>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? "Submitting…" : "Submit Application ↗"}
              </button>
            </form>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
