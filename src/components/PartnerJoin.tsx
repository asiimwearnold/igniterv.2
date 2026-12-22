"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  IconCar,
  IconPackage,
  IconTool,
  type TablerIcon,
} from "@tabler/icons-react";
import type { PublicProvider } from "@/lib/providers-store";
import {
  providerKindLabels,
  providerKinds,
  providerServiceOptions,
  type ProviderKind,
} from "@/lib/types";
import { formatUGX } from "@/lib/pricing";

const KIND_META: Record<
  ProviderKind,
  { icon: TablerIcon; blurb: string; priceLabel: string; servicesLabel: string }
> = {
  mechanic: {
    icon: IconTool,
    blurb:
      "Run a garage or mobile mechanic service? Get discovered and booked by drivers across Kampala.",
    priceLabel: "From-price for a standard service (UGX)",
    servicesLabel: "Services you offer (pick at least one)",
  },
  equipment_reseller: {
    icon: IconPackage,
    blurb:
      "Sell accessories, parts, tyres, electronics or car care through the Ignite RV marketplace.",
    priceLabel: "Typical item price from (UGX)",
    servicesLabel: "What do you sell? (pick at least one)",
  },
  driving_instructor: {
    icon: IconCar,
    blurb:
      "Teach learner or refresher lessons and receive referrals from our driving school.",
    priceLabel: "Lesson price from (UGX)",
    servicesLabel: "Lessons you teach (pick at least one)",
  },
};

export default function PartnerJoin({
  initialPartners,
  initialKind,
}: {
  /** Server-rendered approved partners so the wall paints immediately. */
  initialPartners?: PublicProvider[];
  /** Deep link from the directory banners: /partners?kind=driving_instructor */
  initialKind?: ProviderKind;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<ProviderKind>(initialKind ?? "mechanic");
  const [services, setServices] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [partners, setPartners] = useState<PublicProvider[] | null>(
    initialPartners ?? null,
  );

  useEffect(() => {
    if (initialPartners) return;
    let active = true;
    fetch("/api/partners")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: PublicProvider[]) => {
        if (active) setPartners(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setPartners([]);
      });
    return () => {
      active = false;
    };
  }, [initialPartners]);

  function chooseKind(next: ProviderKind) {
    setKind(next);
    setServices([]);
    setError("");
  }

  function toggleService(service: string) {
    setServices((prev) =>
      prev.includes(service)
        ? prev.filter((s) => s !== service)
        : [...prev, service],
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (services.length === 0) {
      setError("Pick at least one service or speciality for your partner type.");
      return;
    }
    const data = new FormData(e.currentTarget);
    const priceRaw = String(data.get("priceFrom") || "").trim();
    const priceFrom = priceRaw ? Number(priceRaw) : undefined;
    if (priceFrom !== undefined && (!Number.isFinite(priceFrom) || priceFrom <= 0)) {
      setError("Enter a valid from-price, or leave it blank.");
      return;
    }

    const payload = {
      kind,
      businessName: String(data.get("businessName") || "").trim(),
      contactName: String(data.get("contactName") || "").trim(),
      email: String(data.get("email") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      location: String(data.get("location") || "").trim(),
      description: String(data.get("description") || "").trim() || undefined,
      services,
      priceFrom,
      password: String(data.get("password") || ""),
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/partner/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof json.error === "string"
            ? json.error
            : "Could not create your partner account. Please try again.",
        );
        return;
      }
      router.push("/partner");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const meta = KIND_META[kind];

  return (
    <div className="partner-join">
      <section className="mech-block" id="who-can-join">
        <div className="mech-block__head">
          <h2>Who can join?</h2>
          <p>
            Three partner types, one application. Create your profile and our
            partnerships team reviews it within one business day.
          </p>
        </div>
        <div className="partner-kind-grid">
          {providerKinds.map((k) => {
            const Icon = KIND_META[k].icon;
            const active = kind === k;
            return (
              <button
                key={k}
                type="button"
                className={`partner-kind${active ? " partner-kind--active" : ""}`}
                aria-pressed={active}
                onClick={() => chooseKind(k)}
              >
                <span className="partner-kind__icon">
                  <Icon size={22} stroke={1.8} aria-hidden />
                </span>
                <strong>{providerKindLabels[k]}</strong>
                <span>{KIND_META[k].blurb}</span>
                <em>{active ? "Applying as this partner ✓" : "Apply as this partner"}</em>
              </button>
            );
          })}
        </div>
      </section>

      <div className="sell-steps">
        <div className="sell-step">
          <span className="sell-step__num">01</span>
          <h3>Create your account profile</h3>
          <p>
            Add your business details, services and prices, and choose a login.
            Your account starts as <strong>pending review</strong>.
          </p>
        </div>
        <div className="sell-step">
          <span className="sell-step__num">02</span>
          <h3>We review &amp; verify</h3>
          <p>
            Our partnerships team checks your profile and calls you within one
            business day. No payment is needed to apply.
          </p>
        </div>
        <div className="sell-step">
          <span className="sell-step__num">03</span>
          <h3>Get approved &amp; go live</h3>
          <p>
            Approved mechanics appear in the public directory; resellers and
            instructors start receiving leads from our team.
          </p>
        </div>
      </div>

      <section className="mech-booking" id="partner-apply">
        <div className="mech-block__head">
          <h2>Create your partner account</h2>
          <p>
            Applying as <strong>{providerKindLabels[kind]}</strong>. You&apos;ll be
            able to sign in and track your approval status straight away.
          </p>
        </div>
        <form className="sell-form-card" onSubmit={handleSubmit}>
          <div className="sell-form-grid">
            <label className="sell-field">
              <span>Business / garage name</span>
              <input name="businessName" placeholder="e.g. Ntinda Auto Works" required minLength={2} />
            </label>
            <label className="sell-field">
              <span>Contact person</span>
              <input name="contactName" placeholder="Full name" required minLength={2} />
            </label>
            <label className="sell-field">
              <span>Phone number</span>
              <input type="tel" name="phone" placeholder="+256 7XX XXX XXX" required minLength={9} />
            </label>
            <label className="sell-field">
              <span>Email</span>
              <input type="email" name="email" placeholder="you@business.com" required autoComplete="email" />
            </label>
            <label className="sell-field">
              <span>Area / location</span>
              <input name="location" placeholder="e.g. Ntinda, Kampala" required minLength={2} />
            </label>
            <label className="sell-field">
              <span>{meta.priceLabel}</span>
              <input type="number" name="priceFrom" min={1} step={5000} placeholder="Optional" />
            </label>
            <label className="sell-field sell-field--full">
              <span>About your business (optional)</span>
              <textarea
                name="description"
                rows={2}
                placeholder="What you do, experience, brands you work with…"
              />
            </label>
            <div className="sell-field sell-field--full">
              <span>{meta.servicesLabel}</span>
              <div className="partner-service-grid">
                {providerServiceOptions[kind].map((s) => (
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
            <label className="sell-field">
              <span>Password</span>
              <input
                type="password"
                name="password"
                placeholder="At least 8 characters"
                required
                minLength={8}
                autoComplete="new-password"
              />
            </label>
          </div>
          {error && (
            <p className="sell-form-error" role="alert">
              {error}
            </p>
          )}
          <div className="sell-form-actions">
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? "Creating account…" : "Create partner account ↗"}
            </button>
          </div>
          <p className="sell-note">
            Already have a partner account?{" "}
            <Link href="/partner/login" className="service-link" style={{ marginTop: 0 }}>
              Sign in
            </Link>
            . We&apos;ll only use your details to review and verify your business.
          </p>
        </form>
      </section>
      <section className="mech-block" id="approved-partners">
        <div className="mech-block__head">
          <h2>Approved partners</h2>
          <p>
            Verified mechanics, resellers and instructors who have joined the
            Ignite RV platform.
          </p>
        </div>
        {partners === null ? (
          <p className="sell-note">Loading approved partners…</p>
        ) : partners.length === 0 ? (
          <div className="mp-empty">
            <p>
              No approved partners yet — founding partners get priority placement.
              Apply above to be one of the first.
            </p>
          </div>
        ) : (
          <div className="partner-grid">
            {partners.map((p) => {
              const Icon = KIND_META[p.kind].icon;
              return (
                <article key={p.id} className="partner-card">
                  <div className="partner-card__head">
                    <span className="partner-kind__icon">
                      <Icon size={20} stroke={1.8} aria-hidden />
                    </span>
                    <div>
                      <h3>{p.businessName}</h3>
                      <span className="partner-card__meta">
                        {providerKindLabels[p.kind]} · {p.location}
                      </span>
                    </div>
                  </div>
                  {p.description && <p className="partner-card__desc">{p.description}</p>}
                  <div className="mp-card__specs">
                    {p.services.slice(0, 3).map((s) => (
                      <span key={s}>{s}</span>
                    ))}
                    {p.services.length > 3 && (
                      <span>+{p.services.length - 3} more</span>
                    )}
                  </div>
                  <div className="partner-card__foot">
                    <span className="partner-card__verified">✓ Approved partner</span>
                    {p.priceFrom ? (
                      <span className="partner-card__price">
                        From {formatUGX(p.priceFrom)}
                      </span>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
