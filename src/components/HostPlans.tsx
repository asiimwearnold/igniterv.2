"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { IconCheck } from "@tabler/icons-react";
import {
  estimateHostEarnings,
  getPlan,
  rentalPlans,
} from "@/data/rental-plans";
import { formatRate, formatUGX } from "@/lib/pricing";
import { SITE, whatsappMessage } from "@/lib/site";
import { useCustomer } from "@/hooks/useCustomer";

type SuccessState = { reference: string; planName: string; carName: string };

export default function HostPlans() {
  const customer = useCustomer();
  const [dailyRate, setDailyRate] = useState(150000);
  const [trips, setTrips] = useState(6);
  const [avgDays, setAvgDays] = useState(2);
  const [selectedPlan, setSelectedPlan] = useState("steady");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<SuccessState | null>(null);

  const estimates = useMemo(
    () =>
      rentalPlans.map((plan) => ({
        plan,
        est: estimateHostEarnings(plan, {
          dailyRate,
          tripsPerMonth: trips,
          avgDaysPerTrip: avgDays,
        }),
      })),
    [dailyRate, trips, avgDays],
  );
  const bestNet = Math.max(...estimates.map((e) => e.est.net));
  const gross = Math.max(0, Math.round(dailyRate * trips * avgDays));
  const selected = getPlan(selectedPlan);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const yearRaw = String(data.get("carYear") || "").trim();
    const payload = {
      ownerName: String(data.get("ownerName") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      email: String(data.get("email") || "").trim() || undefined,
      planId: selectedPlan,
      carName: String(data.get("carName") || "").trim(),
      carYear: yearRaw ? Number(yearRaw) : undefined,
      carCategory: String(data.get("carCategory") || "suv"),
      carCondition: String(data.get("carCondition") || "used"),
      expectedDailyRate: Number(dailyRate),
      hasInsurance: data.get("hasInsurance") === "on",
      notes: String(data.get("notes") || "").trim() || undefined,
    };

    if (!Number.isFinite(payload.expectedDailyRate) || payload.expectedDailyRate <= 0) {
      setError("Enter a valid expected daily rate.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/host/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof json.error === "string"
            ? json.error
            : "Could not submit your application. Please try again.",
        );
        return;
      }
      setSuccess({
        reference: String(json.reference ?? ""),
        planName: selected?.name ?? selectedPlan,
        carName: payload.carName,
      });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="sell-success">
        <h3>Application received ✓</h3>
        <p>
          Thanks! We&apos;ve received your application to rent out{" "}
          <strong>{success.carName}</strong> on the <strong>{success.planName}</strong> plan.
          Our host team will call you within 24 hours to arrange inspection, photos and your
          first listing.
        </p>
        <div className="booking-success__ref">Reference: {success.reference}</div>
        <div className="car-modal__cta-row" style={{ marginTop: "1rem" }}>
          <button
            type="button"
            className="btn-primary car-modal__cta-btn"
            onClick={() => setSuccess(null)}
          >
            List another car
          </button>
          <Link href="/rent" className="car-modal__cta-btn car-modal__cta-btn--outline">
            See rental listings
          </Link>
          <a
            href={whatsappMessage(
              `Hi Ignite RV, I applied to rent out my ${success.carName} (ref ${success.reference}).`,
            )}
            className="car-modal__cta-btn car-modal__cta-btn--outline"
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp us
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="host-plans">
      <section className="host-calc" id="host-calc">
        <div className="mech-block__head">
          <h2>What could your car earn?</h2>
          <p>
            Set your rate and expected bookings — take-home pay updates for every plan.
          </p>
        </div>
        <div className="host-calc__grid">
          <label className="sell-field">
            <span>Your daily rate (UGX)</span>
            <input
              type="number"
              min={10000}
              step={5000}
              value={dailyRate}
              onChange={(e) => setDailyRate(Math.max(0, Number(e.target.value || 0)))}
            />
          </label>
          <label className="sell-field">
            <span>Trips per month</span>
            <input
              type="number"
              min={1}
              max={30}
              value={trips}
              onChange={(e) => setTrips(Math.max(1, Number(e.target.value || 1)))}
            />
          </label>
          <label className="sell-field">
            <span>Average days per trip</span>
            <input
              type="number"
              min={1}
              max={14}
              value={avgDays}
              onChange={(e) => setAvgDays(Math.max(1, Number(e.target.value || 1)))}
            />
          </label>
        </div>
        <p className="host-calc__gross">
          Estimated gross bookings: <strong>{formatUGX(gross)}</strong> / month{" "}
          <span>
            ({formatRate(dailyRate)} × {trips} trip{trips !== 1 ? "s" : ""} × {avgDays} day
            {avgDays !== 1 ? "s" : ""})
          </span>
        </p>
      </section>

      <section className="host-plan-grid" id="host-plans" aria-label="Host plans">
        {estimates.map(({ plan, est }) => {
          const active = selectedPlan === plan.id;
          const best = est.net === bestNet;
          return (
            <article
              key={plan.id}
              className={`host-plan${plan.featured ? " host-plan--featured" : ""}${
                active ? " host-plan--selected" : ""
              }`}
            >
              <div className="host-plan__head">
                <div>
                  <h3 className="host-plan__name">{plan.name}</h3>
                  <p className="host-plan__tagline">{plan.tagline}</p>
                </div>
                {plan.badge && <span className="mp-badge mp-badge--sale">{plan.badge}</span>}
              </div>

              <div className="host-plan__price">
                <strong>{plan.monthlyFee === 0 ? "UGX 0" : formatUGX(plan.monthlyFee)}</strong>
                <span>/month</span>
                <em>+ {plan.commissionPct}% per booking</em>
              </div>

              <div className="host-plan__net">
                <span>Your estimated take-home</span>
                <strong>{formatUGX(est.net)}</strong>
                <small>
                  gross {formatUGX(est.gross)} − fee {formatUGX(est.commission)}
                  {plan.monthlyFee ? ` − plan ${formatUGX(plan.monthlyFee)}` : ""}
                </small>
                {best && <span className="host-plan__best">Best net at this volume</span>}
              </div>

              <ul className="host-plan__perks">
                {plan.perks.map((perk) => (
                  <li key={perk}>
                    <IconCheck size={14} stroke={2.2} aria-hidden />
                    {perk}
                  </li>
                ))}
              </ul>

              <p className="host-plan__bestfor">Best for: {plan.bestFor}</p>
              <button
                type="button"
                className={active ? "btn-primary host-plan__pick" : "btn-outline host-plan__pick"}
                aria-pressed={active}
                onClick={() => setSelectedPlan(plan.id)}
              >
                {active ? "Selected — applying for this plan" : `Choose ${plan.name}`}
              </button>
            </article>
          );
        })}
      </section>
      <p className="sell-note">
        Founding Host offer: the first 50 approved owners get two months of the Steady plan
        free. Monthly plan fees are invoiced by Mobile Money once approved; commissions are
        deducted automatically from each payout.
      </p>

      <section className="mech-booking" id="apply">
        <div className="mech-block__head">
          <h2>List your car for rent</h2>
          <p>
            Applying for the <strong>{selected?.name ?? selectedPlan}</strong> plan
            {selected
              ? ` — ${selected.commissionPct}% per booking, ${
                  selected.monthlyFee === 0
                    ? "no monthly fee"
                    : `${formatUGX(selected.monthlyFee)}/month`
                }.`
              : "."}{" "}
            We review every car and call you within 24 hours.
          </p>
        </div>
        <form className="sell-form-card" key={customer?.id ?? "guest"} onSubmit={handleSubmit}>
          <div className="sell-form-grid">
            <label className="sell-field">
              <span>Your name</span>
              <input name="ownerName" placeholder="Full name" defaultValue={customer?.name ?? ""} required minLength={2} />
            </label>
            <label className="sell-field">
              <span>Phone number</span>
              <input type="tel" name="phone" placeholder="+256 7XX XXX XXX" defaultValue={customer?.phone ?? ""} required minLength={9} />
            </label>
            <label className="sell-field">
              <span>Email (optional)</span>
              <input type="email" name="email" placeholder="you@example.com" defaultValue={customer?.email ?? ""} />
            </label>
            <label className="sell-field sell-field--full">
              <span>Car make &amp; model</span>
              <input
                name="carName"
                placeholder="e.g. Toyota Land Cruiser Prado TX"
                required
                minLength={2}
              />
            </label>
            <label className="sell-field">
              <span>Year</span>
              <input type="number" name="carYear" min={1990} max={2030} placeholder="e.g. 2018" />
            </label>
            <label className="sell-field">
              <span>Type</span>
              <select name="carCategory" defaultValue="suv">
                <option value="suv">SUV</option>
                <option value="sedan">Sedan</option>
                <option value="truck">Truck / Pickup</option>
              </select>
            </label>
            <label className="sell-field">
              <span>Condition</span>
              <select name="carCondition" defaultValue="used">
                <option value="used">Used</option>
                <option value="new">New</option>
              </select>
            </label>
            <label className="sell-field">
              <span>Your expected daily rate (UGX)</span>
              <input
                type="number"
                min={10000}
                step={5000}
                value={dailyRate}
                onChange={(e) => setDailyRate(Math.max(0, Number(e.target.value || 0)))}
              />
            </label>
            <label className="sell-check-row">
              <input type="checkbox" name="hasInsurance" />
              The car has comprehensive insurance
            </label>
            <label className="sell-field sell-field--full">
              <span>Notes (optional)</span>
              <textarea
                name="notes"
                rows={2}
                placeholder="Mileage, extras, preferred areas, anything we should know…"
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
              {submitting
                ? "Submitting…"
                : `Apply for the ${selected?.name ?? "host"} plan ↗`}
            </button>
          </div>
          <p className="sell-note">
            No payment now. Once approved we inspect and photograph the car and set it live
            on your plan; monthly plan fees start only when your car is live. Questions?
            Call <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a> or{" "}
            <a
              href={whatsappMessage("Hi Ignite RV, I want to rent out my car.")}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp us
            </a>
            .
          </p>
        </form>
      </section>

      <section className="host-faq" id="host-faq">
        <div className="mech-block__head">
          <h2>Host questions, answered</h2>
          <p>Everything owners ask before listing their car.</p>
        </div>
        <details className="host-faq__item">
          <summary>Who cleans, hands over and refuels the car?</summary>
          <p>
            On Kickoff, Steady and Fleet Pro you handle handovers and we send cleaning and
            refuel reminders between trips. On the Hands-off plan Ignite delivers, collects,
            cleans and manages the car end to end.
          </p>
        </details>
        <details className="host-faq__item">
          <summary>How and when do I get paid?</summary>
          <p>
            Ignite RV collects rental payments and sends your share by Mobile Money within 48
            hours of the trip ending, with a statement on WhatsApp. Monthly plan fees are
            invoiced separately once your car is live.
          </p>
        </details>
        <details className="host-faq__item">
          <summary>What happens if the car is damaged?</summary>
          <p>
            Every booking carries a security deposit (typically two days of your rate) and
            cars are inspected at approval. We mediate damage claims and settle repair costs
            from the deposit before payouts are affected.
          </p>
        </details>
        <details className="host-faq__item">
          <summary>Can I still drive my own car?</summary>
          <p>
            Yes. You set the rates and block the dates you need it — only dates you release
            can be booked.
          </p>
        </details>
        <details className="host-faq__item">
          <summary>Do I need comprehensive insurance?</summary>
          <p>
            It is preferred and prioritised for Steady plan owners. If you are unsure, our
            team will advise during the inspection.
          </p>
        </details>
      </section>
    </div>
  );
}
