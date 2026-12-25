"use client";

import { FormEvent, useState } from "react";
import { drivingPackages, getCourseByName } from "@/data/packages";
import FormToast from "./FormToast";
import { useSubmitForm } from "@/hooks/useSubmitForm";

export default function SchoolSection() {
  const { submit, loading, toast, dismissToast } = useSubmitForm();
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
      message: String(data.get("notes") || "") || undefined,
      metadata: {
        package: selectedPkg,
        courseId: getCourseByName(selectedPkg)?.id ?? "",
      },
    });

    if (ok) form.reset();
  }

  return (
    <section className="school-section" id="school">
      {/* Left — packages */}
      <div>
        <div className="section-label">Driving School</div>
        <h2>
          Learn With
          <br />
          <em>Confidence</em>
        </h2>
        <p>
          Our UNEB-accredited instructors have trained over 500 drivers on
          Kampala&apos;s roads. Morning, evening, and weekend classes available.
        </p>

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
      </div>

      {/* Right — enrollment form */}
      <div className="school-form-col">
        <div className="school-form-card">
          <h3 className="school-form-title">Enroll in {selectedPkg}</h3>
          <p className="school-form-subtitle">
            Fill in your details and we&apos;ll confirm your slot within 24 hours.
          </p>
          {toast && (
            <FormToast
              type={toast.type}
              message={toast.message}
              onDismiss={dismissToast}
            />
          )}
          <form className="enroll-form" onSubmit={handleEnroll}>
            <input type="text" name="name" placeholder="Full name" required />
            <input type="tel" name="phone" placeholder="Phone number" required />
            <textarea name="notes" placeholder="Preferred schedule — e.g. weekday mornings (optional)" />
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? "Submitting…" : `Enroll in ${selectedPkg} ↗`}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
