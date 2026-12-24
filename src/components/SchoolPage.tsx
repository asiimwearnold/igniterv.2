"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { drivingPackages } from "@/data/packages";
import FormToast from "./FormToast";
import { useSubmitForm } from "@/hooks/useSubmitForm";
import { useCustomer } from "@/hooks/useCustomer";
import FadeIn from "./FadeIn";
import PageSidebarLayout from "./PageSidebarLayout";
import {
  IconCertificate,
  IconClock,
  IconMapPin,
  IconUsers,
} from "@tabler/icons-react";

const features = [
  { icon: IconCertificate, text: "UNEB-accredited instructors" },
  { icon: IconUsers, text: "500+ drivers trained" },
  { icon: IconClock, text: "Morning, evening & weekend classes" },
  { icon: IconMapPin, text: "Nakawa Industrial Road, Kampala" },
];

export default function SchoolPage() {
  const { submit, loading, toast, dismissToast } = useSubmitForm();
  const customer = useCustomer();
  const [selectedPkg, setSelectedPkg] = useState(
    drivingPackages.find((p) => p.featured)?.name ?? drivingPackages[0].name,
  );

  async function handleEnroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const ok = await submit({
      type: "enrollment",
      name: String(data.get("name")),
      phone: String(data.get("phone")),
      email: String(data.get("email") || "") || customer?.email || undefined,
      message: String(data.get("notes") || "") || undefined,
      metadata: { package: selectedPkg },
    });
    if (ok) form.reset();
  }

  return (
    <div className="inner-page">
      {/* Hero */}
      <div className="inner-page__hero inner-page__hero--school">
        <div className="inner-page__hero-inner">
          <FadeIn>
            <div className="section-label">Driving School</div>
            <h1 className="inner-page__title">
              Learn With <em>Confidence</em>
            </h1>
            <p className="inner-page__sub">
              Our UNEB-accredited instructors have trained over 500 drivers on
              Kampala&apos;s roads. Pick a package and enroll in minutes.
            </p>
            <div className="school-features">
              {features.map((f) => (
                <div key={f.text} className="school-feature">
                  <f.icon size={16} stroke={1.75} aria-hidden />
                  <span>{f.text}</span>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </div>

      <div className="inner-page__body">
        <PageSidebarLayout
          active="school"
          sections={[
            { href: "#school-packages", label: "Packages" },
            { href: "#school-enroll", label: "Enroll now" },
          ]}
        >
        <div className="school-layout">
          {/* Packages */}
          <div id="school-packages">
            <h2 className="school-section-title">Choose a Package</h2>
            <div className="packages">
              {drivingPackages.map((pkg) => (
                <button
                  key={pkg.name}
                  type="button"
                  className={`pkg pkg-btn${pkg.featured ? " featured" : ""}${selectedPkg === pkg.name ? " pkg--selected" : ""}`}
                  onClick={() => setSelectedPkg(pkg.name)}
                  aria-pressed={selectedPkg === pkg.name}
                >
                  <div>
                    <div className="pkg-name">
                      {pkg.name}
                      {selectedPkg === pkg.name && (
                        <span className="pkg-selected-badge" aria-hidden>✓ Selected</span>
                      )}
                    </div>
                    <div className="pkg-desc">{pkg.description}</div>
                  </div>
                  <div className="pkg-price">{pkg.price}</div>
                </button>
              ))}
            </div>

            {/* What's included */}
            <div className="school-included">
              <h3>What&apos;s included in every package</h3>
              <ul>
                {[
                  "Certified UNEB instructor",
                  "Theory class materials",
                  "Practical sessions on Kampala roads",
                  "Test preparation guidance",
                  "Flexible scheduling",
                ].map((item) => (
                  <li key={item}>
                    <span className="car-modal__check" aria-hidden>✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Enrollment form */}
          <div className="school-form-col" id="school-enroll">
            <div className="school-form-card">
              <h2 className="school-form-title">Enroll in {selectedPkg}</h2>
              <p className="school-form-subtitle">
                We&apos;ll confirm your slot within 24 hours.
              </p>
              {toast && (
                <FormToast
                  type={toast.type}
                  message={toast.message}
                  onDismiss={dismissToast}
                  action={
                    toast.type === "success" && !customer ? (
                      <Link href="/register?intent=driving_school">
                        Create an account to track your enrolment ↗
                      </Link>
                    ) : undefined
                  }
                />
              )}
              <form className="enroll-form" key={customer?.id ?? "guest"} onSubmit={handleEnroll}>
                <input type="text" name="name" placeholder="Full name" defaultValue={customer?.name ?? ""} required />
                <input type="tel" name="phone" placeholder="Phone number" defaultValue={customer?.phone ?? ""} required />
                <input type="email" name="email" placeholder="Email (optional)" defaultValue={customer?.email ?? ""} />
                <textarea
                  name="notes"
                  placeholder="Preferred schedule — e.g. weekday mornings (optional)"
                />
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? "Submitting…" : `Enroll in ${selectedPkg} ↗`}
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
