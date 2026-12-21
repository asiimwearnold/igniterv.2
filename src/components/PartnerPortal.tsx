"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useRef, useState } from "react";
import type { SafeProvider } from "@/lib/providers-store";
import {
  providerKindLabels,
  providerServiceOptions,
  providerStatusLabels,
} from "@/lib/types";
import { SITE, whatsappMessage } from "@/lib/site";

export default function PartnerPortal({
  provider: initial,
}: {
  provider: SafeProvider;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [provider, setProvider] = useState(initial);
  const [services, setServices] = useState<string[]>(initial.services);
  const [saving, setSaving] = useState<"save" | "resubmit" | null>(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const reference = provider.id.slice(0, 8).toUpperCase();
  const options = providerServiceOptions[provider.kind];
  const kindLabel = providerKindLabels[provider.kind];

  function toggleService(service: string) {
    setServices((prev) =>
      prev.includes(service)
        ? prev.filter((s) => s !== service)
        : [...prev, service],
    );
  }

  async function submit(action: "save" | "resubmit") {
    const form = formRef.current;
    if (!form) return;
    setError("");
    setMsg("");
    if (services.length === 0) {
      setError("Keep at least one service selected.");
      return;
    }
    const data = new FormData(form);
    const priceRaw = String(data.get("priceFrom") || "").trim();
    const priceFrom = priceRaw ? Number(priceRaw) : undefined;
    if (priceFrom !== undefined && (!Number.isFinite(priceFrom) || priceFrom <= 0)) {
      setError("Enter a valid from-price, or leave it blank.");
      return;
    }

    setSaving(action);
    try {
      const res = await fetch("/api/partner/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: String(data.get("businessName") || "").trim(),
          contactName: String(data.get("contactName") || "").trim(),
          phone: String(data.get("phone") || "").trim(),
          location: String(data.get("location") || "").trim(),
          description: String(data.get("description") || "").trim() || undefined,
          services,
          priceFrom,
          action,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof json.error === "string" ? json.error : "Could not save changes.",
        );
        return;
      }
      const updated = json.provider as SafeProvider;
      setProvider(updated);
      setServices(updated.services ?? services);
      setMsg(
        action === "resubmit"
          ? "Profile saved and resubmitted — our team will review it again."
          : updated.status === "approved" && updated.kind === "mechanic"
            ? "Profile saved — your public directory listing is updated."
            : "Profile saved.",
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(null);
    }
  }

  async function signOut() {
    await fetch("/api/partner/logout", { method: "POST" });
    router.push("/partners");
    router.refresh();
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submit("save");
  }

  return (
    <div className="inner-page">
      <div className="inner-page__hero">
        <div className="inner-page__hero-inner">
          <div className="section-label">Partner Portal · {kindLabel}</div>
          <h1 className="inner-page__title">{provider.businessName}</h1>
          <p className="inner-page__sub">
            Track your approval status and keep your partner profile up to date.
          </p>
          <div className="garage-profile">
            <span>{provider.contactName}</span>
            <span aria-hidden>·</span>
            <span>{provider.email}</span>
            <button type="button" className="garage-signout" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </div>
      <div className="inner-page__body">
        <div className="partner-join">
          <section className={`partner-status partner-status--${provider.status}`}>
            <span className={`badge badge--${provider.status}`}>
              {providerStatusLabels[provider.status]}
            </span>
            {provider.status === "pending" && (
              <>
                <h2>Application under review</h2>
                <p>
                  Thanks {provider.contactName}! We&apos;ve received{" "}
                  <strong>{provider.businessName}</strong>&apos;s application as a{" "}
                  <strong>{kindLabel}</strong>. Our partnerships team reviews new
                  partners within one business day — we&apos;ll call or email{" "}
                  <strong>{provider.email}</strong> once you&apos;re approved.
                </p>
                <p className="sell-note">
                  Reference: PROV-{reference}. You can keep updating your details
                  below while you wait.
                </p>
              </>
            )}
            {provider.status === "approved" && (
              <>
                <h2>You&apos;re an approved Ignite RV partner</h2>
                {provider.kind === "mechanic" ? (
                  <>
                    <p>
                      <strong>{provider.businessName}</strong> is now live in the
                      mechanics directory. Customers can find you, see your
                      services and book slots — and any profile edits you save here
                      update your listing.
                    </p>
                    <div className="car-modal__cta-row">
                      <Link href="/mechanics" className="car-modal__cta-btn">
                        View mechanics directory ↗
                      </Link>
                      <a
                        href={whatsappMessage(
                          `Hi Ignite RV, I'm an approved partner (${provider.businessName}).`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="car-modal__cta-btn car-modal__cta-btn--outline"
                      >
                        WhatsApp the team
                      </a>
                    </div>
                  </>
                ) : provider.kind === "equipment_reseller" ? (
                  <>
                    <p>
                      You&apos;re approved to sell car equipment with Ignite RV.
                      Submit items through our sell form or bring stock to our
                      Nakawa showroom — our team photographs, prices and lists
                      every item for you.
                    </p>
                    <div className="car-modal__cta-row">
                      <Link href="/sell" className="car-modal__cta-btn">
                        Submit an item to sell ↗
                      </Link>
                      <a
                        href={whatsappMessage(
                          `Hi Ignite RV, I'm an approved equipment reseller (${provider.businessName}). Here is my stock list:`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="car-modal__cta-btn car-modal__cta-btn--outline"
                      >
                        Send stock list on WhatsApp
                      </a>
                    </div>
                  </>
                ) : (
                  <>
                    <p>
                      You&apos;re approved as a driving instructor. Our driving
                      school team will contact you about learner and refresher
                      lesson referrals.
                    </p>
                    <div className="car-modal__cta-row">
                      <Link href="/school" className="car-modal__cta-btn">
                        See the driving school ↗
                      </Link>
                      <a
                        href={whatsappMessage(
                          `Hi Ignite RV, I'm an approved driving instructor (${provider.businessName}).`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="car-modal__cta-btn car-modal__cta-btn--outline"
                      >
                        WhatsApp the team
                      </a>
                    </div>
                  </>
                )}
              </>
            )}
            {provider.status === "rejected" && (
              <>
                <h2>Application not approved</h2>
                <p>
                  {provider.reviewNote ??
                    "Our team couldn't verify your details this time."}{" "}
                  Update your profile below and resubmit — we&apos;ll take another
                  look within one business day.
                </p>
                <p className="sell-note">
                  Reference: PROV-{reference}. Questions? Call {SITE.phoneDisplay}.
                </p>
              </>
            )}
          </section>
          <section className="mech-booking">
            <div className="mech-block__head">
              <h2>
                {provider.status === "approved"
                  ? "Edit your partner profile"
                  : "Your partner profile"}
              </h2>
              <p>
                Keep your details accurate — customers and our team rely on them
                {provider.status === "approved" && provider.kind === "mechanic"
                  ? ", and saving updates your public listing"
                  : ""}
                .
              </p>
            </div>
            <form ref={formRef} className="sell-form-card" onSubmit={onSubmit}>
              <div className="sell-form-grid">
                <label className="sell-field">
                  <span>Business / garage name</span>
                  <input
                    name="businessName"
                    defaultValue={provider.businessName}
                    required
                    minLength={2}
                  />
                </label>
                <label className="sell-field">
                  <span>Contact person</span>
                  <input
                    name="contactName"
                    defaultValue={provider.contactName}
                    required
                    minLength={2}
                  />
                </label>
                <label className="sell-field">
                  <span>Phone number</span>
                  <input
                    type="tel"
                    name="phone"
                    defaultValue={provider.phone}
                    required
                    minLength={9}
                  />
                </label>
                <label className="sell-field">
                  <span>Area / location</span>
                  <input
                    name="location"
                    defaultValue={provider.location}
                    required
                    minLength={2}
                  />
                </label>
                <label className="sell-field">
                  <span>From-price (UGX, optional)</span>
                  <input
                    type="number"
                    name="priceFrom"
                    min={1}
                    step={5000}
                    defaultValue={provider.priceFrom ?? ""}
                  />
                </label>
                <label className="sell-field sell-field--full">
                  <span>About your business (optional)</span>
                  <textarea
                    name="description"
                    rows={2}
                    defaultValue={provider.description ?? ""}
                  />
                </label>
                <div className="sell-field sell-field--full">
                  <span>Services / specialities</span>
                  <div className="partner-service-grid">
                    {options.map((s) => (
                      <label key={s} className="partner-service">
                        <input
                          type="checkbox"
                          checked={services.includes(s)}
                          onChange={() => toggleService(s)}
                        />
                        <span>{s}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              {error && (
                <p className="sell-form-error" role="alert">
                  {error}
                </p>
              )}
              {msg && (
                <p className="partner-ok" role="status">
                  {msg}
                </p>
              )}
              <div className="sell-form-actions">
                <button type="submit" className="btn-primary" disabled={saving !== null}>
                  {saving === "save" ? "Saving…" : "Save changes"}
                </button>
                {provider.status === "rejected" && (
                  <button
                    type="button"
                    className="btn-outline"
                    disabled={saving !== null}
                    onClick={() => submit("resubmit")}
                  >
                    {saving === "resubmit"
                      ? "Resubmitting…"
                      : "Save & resubmit for review"}
                  </button>
                )}
              </div>
              <p className="sell-note">
                Signed in as {provider.email}. Partner type: {kindLabel} — call{" "}
                {SITE.phoneDisplay} to change it.
              </p>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
