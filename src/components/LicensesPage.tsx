"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import {
  IconCheck,
  IconFileText,
  IconId,
  IconSchool,
  IconShieldCheck,
  IconClock,
} from "@tabler/icons-react";
import FadeIn from "./FadeIn";
import { useCustomer } from "@/hooks/useCustomer";
import PageSidebarLayout from "./PageSidebarLayout";
import FormToast from "./FormToast";

const PIPELINE = [
  {
    icon: IconFileText,
    stage: "01",
    title: "Document Check",
    desc: "We verify your National ID, passport photos, and medical certificate before submission.",
  },
  {
    icon: IconSchool,
    stage: "02",
    title: "UNEB Registration",
    desc: "We register you with the Uganda National Examinations Board for the learner permit test.",
  },
  {
    icon: IconCheck,
    stage: "03",
    title: "Theory & Practical Tests",
    desc: "Sit your theory exam and practical driving test — we prep you for both.",
  },
  {
    icon: IconId,
    stage: "04",
    title: "URA License Issuance",
    desc: "We submit your results to URA and collect your official driving license on your behalf.",
  },
];

const FAQS = [
  {
    q: "How long does the full process take?",
    a: "Typically 4–8 weeks from document submission to license issuance, depending on UNEB test dates.",
  },
  {
    q: "What documents do I need?",
    a: "National ID (or passport), 4 passport-size photos, and a medical certificate from a registered clinic.",
  },
  {
    q: "Can you help with license renewals?",
    a: "Yes — we handle renewals, provisional upgrades, and replacements for lost licenses.",
  },
  {
    q: "Do I need to have completed driving school first?",
    a: "For a learner permit you don't need prior lessons, but we strongly recommend our driving school packages for the practical test.",
  },
];

export default function LicensesPage() {
  const customer = useCustomer();
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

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
      setToast({ type: "success", message: "Application submitted! We'll contact you within 24 hours." });
      form.reset();
    } catch (err) {
      setToast({ type: "error", message: err instanceof Error ? err.message : "Submission failed" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inner-page">
      {/* Hero */}
      <div className="inner-page__hero inner-page__hero--license">
        <div className="inner-page__hero-inner">
          <FadeIn>
            <div className="section-label">License Processing</div>
            <h1 className="inner-page__title">
              UNEB &amp; URA <em>Made Simple</em>
            </h1>
            <p className="inner-page__sub">
              We track your application from document check through UNEB registration,
              theory and practical tests, to URA license issuance — all handled for you.
            </p>
            <div className="license-trust-row">
              <span><IconShieldCheck size={16} aria-hidden /> Official UNEB process</span>
              <span><IconClock size={16} aria-hidden /> 4–8 weeks typical</span>
              <span><IconCheck size={16} aria-hidden /> Full support included</span>
            </div>
          </FadeIn>
        </div>
      </div>

      <div className="inner-page__body">
        <PageSidebarLayout
          active="licenses"
          sections={[
            { href: "#license-steps", label: "How it works" },
            { href: "#license-faq", label: "Common questions" },
            { href: "#license-apply", label: "Start application" },
          ]}
        >
        <div className="license-layout">
          {/* Left: pipeline + FAQ */}
          <div id="license-steps">
            <h2 className="license-section-title">How it works</h2>
            <div className="license-pipeline-cards">
              {PIPELINE.map((step, i) => (
                <FadeIn key={step.stage} delay={i * 60}>
                  <div className="license-pipeline-card">
                    <div className="license-pipeline-card__num">{step.stage}</div>
                    <div className="license-pipeline-card__icon">
                      <step.icon size={20} aria-hidden />
                    </div>
                    <div>
                      <h3>{step.title}</h3>
                      <p>{step.desc}</p>
                    </div>
                  </div>
                </FadeIn>
              ))}
            </div>

            <h2 className="license-section-title" style={{ marginTop: "2.5rem" }}>
              Common questions
            </h2>
            <div className="license-faqs" id="license-faq">
              {FAQS.map((faq, i) => (
                <div key={i} className={`license-faq${openFaq === i ? " open" : ""}`}>
                  <button
                    type="button"
                    className="license-faq__q"
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    aria-expanded={openFaq === i}
                  >
                    {faq.q}
                    <span className="license-faq__arrow" aria-hidden>
                      {openFaq === i ? "−" : "+"}
                    </span>
                  </button>
                  {openFaq === i && <p className="license-faq__a">{faq.a}</p>}
                </div>
              ))}
            </div>
          </div>

          {/* Right: application form */}
          <div className="school-form-col" id="license-apply">
            <div className="school-form-card">
              <h2 className="school-form-title">Start Your Application</h2>
              <p className="school-form-subtitle">
                Fill in your details and an agent will call you within 24 hours to guide you through the next steps.
              </p>
              {toast && (
                <FormToast
                  type={toast.type}
                  message={toast.message}
                  onDismiss={() => setToast(null)}
                  action={
                    toast.type === "success" && !customer && trackingId ? (
                      <Link href="/register?intent=license">
                        Create an account to track this application ↗
                      </Link>
                    ) : undefined
                  }
                />
              )}
              {trackingId && (
                <div className="license-tracking-box">
                  <span>Your tracking ref:</span>
                  <code>{trackingId.slice(0, 8).toUpperCase()}</code>
                  <span>Save this for updates.</span>
                </div>
              )}
              <form className="enroll-form" key={customer?.id ?? "guest"} onSubmit={handleSubmit}>
                <input type="text" name="name" placeholder="Full legal name" defaultValue={customer?.name ?? ""} required />
                <input type="tel" name="phone" placeholder="Phone number" defaultValue={customer?.phone ?? ""} required />
                <input type="email" name="email" placeholder="Email (optional)" defaultValue={customer?.email ?? ""} />
                <input type="text" name="nationalId" placeholder="National ID / NIN (optional)" />
                <select name="licenseType" defaultValue="learner" required>
                  <option value="learner">Learner Permit (new driver)</option>
                  <option value="provisional">Provisional License</option>
                  <option value="full">Full Driving License</option>
                  <option value="renewal">License Renewal</option>
                </select>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? "Submitting…" : "Submit Application ↗"}
                </button>
              </form>
            </div>
          </div>
        </div>
        </PageSidebarLayout>
      </div>
    </div>
  );
}
