"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconMapPin,
  IconTools,
} from "@tabler/icons-react";
import type { Mechanic } from "@/lib/types";
import { mechanicServiceTypes, serviceLocationLabels } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import { contactWhatsAppHref } from "@/lib/site";
import { initials, isMobileMechanic } from "@/lib/mechanic-display";
import {
  fetchJsonCachedOptional,
  invalidateClientCache,
} from "@/lib/client-cache";
import { useCustomer } from "@/hooks/useCustomer";

const TIME_SLOTS = [
  "8am – 10am",
  "10am – 12pm",
  "12pm – 2pm",
  "2pm – 4pm",
  "4pm – 6pm",
];

type StepKey = "mechanic" | "service" | "details" | "when" | "review";

type BookingSuccess = {
  reference: string;
  serviceType: string;
  preferredDate: string;
  preferredTime: string;
  mechanicName?: string;
  notified?: { email: boolean; whatsapp: boolean };
};

const STEP_TITLES: Record<StepKey, string> = {
  mechanic: "Pick a mechanic",
  service: "What does your car need?",
  details: "Your car & where",
  when: "When works for you?",
  review: "Review & send",
};

/**
 * Card-flow mechanic booking: a short, step-by-step request that ends by
 * notifying the garage. Replaces the old flat form on both the directory and
 * the mechanic profile. Locked to a single mechanic on the profile.
 */
export default function BookingWizard({
  mechanics,
  initialMechanicId = "",
  lockMechanic = false,
  initialServiceType,
  onClose,
}: {
  mechanics: Mechanic[];
  initialMechanicId?: string;
  lockMechanic?: boolean;
  initialServiceType?: string;
  onClose?: () => void;
}) {
  const customer = useCustomer();
  const today = new Date().toISOString().slice(0, 10);

  const initialMechanic = lockMechanic
    ? mechanics.find((m) => m.id === initialMechanicId) ?? mechanics[0]
    : initialMechanicId
      ? mechanics.find((m) => m.id === initialMechanicId)
      : undefined;

  const steps: StepKey[] = lockMechanic
    ? ["service", "details", "when", "review"]
    : ["mechanic", "service", "details", "when", "review"];

  const [stepIndex, setStepIndex] = useState(
    !lockMechanic && initialMechanic ? 1 : 0,
  );
  const [mechanicId, setMechanicId] = useState(initialMechanic?.id ?? "");
  const [serviceType, setServiceType] = useState(
    initialServiceType ??
      initialMechanic?.services[0] ??
      mechanicServiceTypes[0],
  );
  const [vehicleEdit, setVehicleEdit] = useState<string | null>(null);
  const [lastVehicle, setLastVehicle] = useState("");
  const [locationChoice, setLocationChoice] = useState<
    "drop_off" | "pickup" | null
  >(null);
  const [notes, setNotes] = useState("");
  const [preferredDate, setPreferredDate] = useState(today);
  const [preferredTime, setPreferredTime] = useState(TIME_SLOTS[0]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [nameEdit, setNameEdit] = useState<string | null>(null);
  const [phoneEdit, setPhoneEdit] = useState<string | null>(null);
  const [emailEdit, setEmailEdit] = useState<string | null>(null);
  const [editContact, setEditContact] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<BookingSuccess | null>(null);

  const step = steps[stepIndex];
  const selectedMechanic = mechanics.find((m) => m.id === mechanicId) ?? null;
  const mobile = selectedMechanic ? isMobileMechanic(selectedMechanic) : false;
  const serviceLocation: "drop_off" | "pickup" =
    locationChoice ?? (mobile ? "pickup" : "drop_off");

  const serviceOptions =
    selectedMechanic && selectedMechanic.services.length > 0
      ? [...selectedMechanic.services]
      : [...mechanicServiceTypes];

  useEffect(() => {
    if (!customer) return;
    let active = true;
    fetchJsonCachedOptional<{ bookings: { vehicle: string }[] }>(
      "/api/mechanics/bookings",
      { bookings: [] },
      30000,
    )
      .then((json) => {
        if (active && Array.isArray(json.bookings) && json.bookings[0]?.vehicle) {
          setLastVehicle(json.bookings[0].vehicle);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [customer]);

  const name = nameEdit ?? customer?.name ?? "";
  const phone = phoneEdit ?? customer?.phone ?? "";
  const email = emailEdit ?? customer?.email ?? "";
  const vehicle = vehicleEdit ?? lastVehicle;
  const vehicleFromLastBooking = Boolean(lastVehicle) && vehicle === lastVehicle;
  const contactEdited =
    nameEdit !== null || phoneEdit !== null || emailEdit !== null;
  const showContactSummary = Boolean(customer) && !editContact && !contactEdited;

  const days: { iso: string; label: string }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const label =
      i === 0
        ? "Today"
        : i === 1
          ? "Tomorrow"
          : d.toLocaleDateString("en-UG", {
              weekday: "short",
              day: "numeric",
              month: "short",
            });
    days.push({ iso, label });
  }

  function chooseMechanic(id: string) {
    const m = mechanics.find((x) => x.id === id);
    setMechanicId(id);
    if (m && !m.services.includes(serviceType)) {
      setServiceType(m.services[0] ?? mechanicServiceTypes[0]);
    }
  }

  function next() {
    setError("");
    if (step === "mechanic" && !selectedMechanic) {
      setError("Pick a mechanic to continue.");
      return;
    }
    if (step === "details" && vehicle.trim().length < 3) {
      setError("Tell us your car — make, model or number plate.");
      return;
    }
    if (stepIndex < steps.length - 1) setStepIndex(stepIndex + 1);
  }

  function back() {
    setError("");
    if (stepIndex > 0) setStepIndex(stepIndex - 1);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2 || phone.trim().length < 9) {
      setError("Add your name and phone number so the garage can reach you.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/mechanics/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mechanicId: selectedMechanic?.id || undefined,
          customerName: name.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          vehicle: vehicle.trim(),
          serviceType,
          preferredDate,
          preferredTime,
          serviceLocation,
          notes: notes.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof json.error === "string"
            ? json.error
            : "Could not send your request.",
        );
        return;
      }
      const b = json.booking;
      setSuccess({
        reference: String(b.id).slice(0, 8).toUpperCase(),
        serviceType: b.serviceType,
        preferredDate: b.preferredDate,
        preferredTime: b.preferredTime,
        mechanicName: b.mechanicName,
        notified: json.notified,
      });
      invalidateClientCache("/api/mechanics/bookings");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    const waHref = selectedMechanic?.phone
      ? contactWhatsAppHref(
          selectedMechanic.phone,
          `Hi ${selectedMechanic.name}, I just sent a booking request (${success.reference}) via Ignite RV — ${success.serviceType} on ${success.preferredDate} (${success.preferredTime}).`,
        )
      : null;
    return (
      <div className="sell-success bk-success" role="status">
        <h3>Request sent ✓</h3>
        <p>
          Your <strong>{success.serviceType}</strong> is requested for{" "}
          <strong>
            {success.preferredDate} ({success.preferredTime})
          </strong>
          {success.mechanicName ? (
            <>
              {" "}
              with <strong>{success.mechanicName}</strong>
            </>
          ) : null}
          . {success.mechanicName ?? "The garage"} has been notified
          {success.notified?.email && success.notified.whatsapp
            ? " by email and WhatsApp"
            : success.notified?.email
              ? " by email"
              : success.notified?.whatsapp
                ? " by WhatsApp"
                : ""}{" "}
          and usually replies within 2 hours.
        </p>
        <ol className="bk-timeline">
          <li className="is-done">
            <span aria-hidden>✓</span> Request sent — just now
          </li>
          <li>
            <span aria-hidden>2</span>{" "}
            {success.mechanicName ?? "The garage"} confirms the price and time
          </li>
          <li>
            <span aria-hidden>3</span> You pay the garage after the service
          </li>
        </ol>
        <div className="booking-success__ref">Reference: {success.reference}</div>
        <div className="car-modal__cta-row" style={{ marginTop: "1rem" }}>
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="car-modal__cta-btn"
            >
              Message {selectedMechanic?.name} on WhatsApp
            </a>
          )}
          {customer && (
            <Link
              href="/account?tab=services"
              className="car-modal__cta-btn car-modal__cta-btn--outline"
            >
              View in My Account
            </Link>
          )}
          {onClose ? (
            <button
              type="button"
              className="btn-primary car-modal__cta-btn"
              onClick={onClose}
            >
              Done
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary car-modal__cta-btn"
              onClick={() => setSuccess(null)}
            >
              Book another service
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bk-wizard">
      <div className="bk-steps" aria-hidden="true">
        {steps.map((s, i) => (
          <span
            key={s}
            className={`bk-step-dot${i <= stepIndex ? " is-on" : ""}`}
          />
        ))}
      </div>
      <div className="bk-step-head">
        <p className="bk-step-count">
          Step {stepIndex + 1} of {steps.length}
        </p>
        <h3 className="bk-step-title">{STEP_TITLES[step]}</h3>
      </div>

      <form
        onSubmit={(e) => {
          if (step === "review") submit(e);
          else {
            e.preventDefault();
            next();
          }
        }}
      >
        {step === "mechanic" && (
          <div className="bk-mech-list" role="radiogroup" aria-label="Mechanic">
            {mechanics
              .filter((m) => m.available !== false)
              .map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`bk-mech-card${mechanicId === m.id ? " active" : ""}`}
                  onClick={() => chooseMechanic(m.id)}
                  aria-pressed={mechanicId === m.id}
                >
                  <span className="mech-avatar" aria-hidden>
                    {initials(m.name)}
                  </span>
                  <span className="bk-mech-card__id">
                    <strong>{m.name}</strong>
                    <span>
                      {m.garage} · {m.rating.toFixed(1)} ★ · from{" "}
                      {formatUGX(m.priceFrom)}
                    </span>
                  </span>
                  {mechanicId === m.id && (
                    <IconCheck size={18} stroke={2.5} aria-hidden />
                  )}
                </button>
              ))}
          </div>
        )}

        {step === "service" && (
          <div className="bk-service-grid" role="radiogroup" aria-label="Service">
            {serviceOptions.map((s) => (
              <button
                key={s}
                type="button"
                className={`mech-service-tile${serviceType === s ? " active" : ""}`}
                onClick={() => setServiceType(s)}
                aria-pressed={serviceType === s}
              >
                <span className="mech-service-tile__icon" aria-hidden>
                  <IconTools size={19} />
                </span>
                {s}
              </button>
            ))}
          </div>
        )}

        {step === "details" && (
          <div className="sell-form-grid">
            <label className="sell-field sell-field--full">
              <span>Your car</span>
              <input
                value={vehicle}
                onChange={(e) => setVehicleEdit(e.target.value)}
                placeholder="e.g. Toyota RAV4 · UBA 123A"
              />
              {vehicleFromLastBooking && (
                <em className="mech-field-hint"> from your last booking</em>
              )}
            </label>
            <div className="sell-field sell-field--full">
              <span>Where?</span>
              <div className="bk-location-grid" role="radiogroup" aria-label="Location">
                <button
                  type="button"
                  className={`bk-location${serviceLocation === "drop_off" ? " active" : ""}`}
                  onClick={() => setLocationChoice("drop_off")}
                  aria-pressed={serviceLocation === "drop_off"}
                >
                  <IconMapPin size={20} aria-hidden />
                  <strong>Drop off at the garage</strong>
                  <span>{selectedMechanic?.location ?? "Their workshop"}</span>
                </button>
                {mobile && (
                  <button
                    type="button"
                    className={`bk-location${serviceLocation === "pickup" ? " active" : ""}`}
                    onClick={() => setLocationChoice("pickup")}
                    aria-pressed={serviceLocation === "pickup"}
                  >
                    <IconMapPin size={20} aria-hidden />
                    <strong>Pickup from my location</strong>
                    <span>Mobile service — they come to you</span>
                  </button>
                )}
              </div>
            </div>
            <label className="sell-field sell-field--full">
              <span>Notes (optional)</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Symptoms, sounds, warning lights, preferred garage…"
              />
            </label>
          </div>
        )}

        {step === "when" && (
          <div className="bk-when">
            <div className="bk-days" role="radiogroup" aria-label="Preferred date">
              {days.map((d) => (
                <button
                  key={d.iso}
                  type="button"
                  className={`bk-day${preferredDate === d.iso && !showDatePicker ? " active" : ""}`}
                  onClick={() => {
                    setPreferredDate(d.iso);
                    setShowDatePicker(false);
                  }}
                  aria-pressed={preferredDate === d.iso && !showDatePicker}
                >
                  {d.label}
                </button>
              ))}
              <button
                type="button"
                className={`bk-day bk-day--pick${showDatePicker ? " active" : ""}`}
                onClick={() => setShowDatePicker(true)}
                aria-pressed={showDatePicker}
              >
                Pick a date
              </button>
            </div>
            {showDatePicker && (
              <input
                type="date"
                className="bk-date-input"
                min={today}
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                aria-label="Choose a date"
              />
            )}
            <div className="bk-slots" role="radiogroup" aria-label="Preferred time">
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  className={`bk-slot${preferredTime === slot ? " active" : ""}`}
                  onClick={() => setPreferredTime(slot)}
                  aria-pressed={preferredTime === slot}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === "review" && (
          <div className="bk-review">
            <div className="bk-summary">
              {selectedMechanic && (
                <div className="mech-booking-context">
                  <div className="mech-avatar" aria-hidden>
                    {initials(selectedMechanic.name)}
                  </div>
                  <div className="mech-booking-context__id">
                    <strong>{selectedMechanic.name}</strong>
                    <span>
                      {selectedMechanic.garage} · {selectedMechanic.rating.toFixed(1)}{" "}
                      ★ · from {formatUGX(selectedMechanic.priceFrom)}
                    </span>
                  </div>
                </div>
              )}
              <dl className="bk-summary__rows">
                <div>
                  <dt>Service</dt>
                  <dd>{serviceType}</dd>
                </div>
                <div>
                  <dt>Car</dt>
                  <dd>{vehicle}</dd>
                </div>
                <div>
                  <dt>When</dt>
                  <dd>
                    {preferredDate} · {preferredTime}
                  </dd>
                </div>
                <div>
                  <dt>Where</dt>
                  <dd>{serviceLocationLabels[serviceLocation]}</dd>
                </div>
              </dl>
              <p className="sell-note">
                No payment now — you pay the garage after the service.
                &ldquo;From&rdquo; prices are estimates;{" "}
                {selectedMechanic?.name ?? "the garage"} confirms the final quote.
              </p>
            </div>

            {showContactSummary ? (
              <div className="sell-field sell-field--full mech-contact-summary">
                <span>Your contact details</span>
                <div className="mech-contact-summary__row">
                  <p>
                    <strong>{customer?.name}</strong> · {customer?.phone}
                    {customer?.email ? ` · ${customer.email}` : ""}
                  </p>
                  <button
                    type="button"
                    className="mech-context-change"
                    onClick={() => setEditContact(true)}
                  >
                    Edit details
                  </button>
                </div>
              </div>
            ) : (
              <div className="sell-form-grid">
                <label className="sell-field">
                  <span>Your name</span>
                  <input
                    value={name}
                    onChange={(e) => setNameEdit(e.target.value)}
                    placeholder="Full name"
                  />
                </label>
                <label className="sell-field">
                  <span>Phone number</span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhoneEdit(e.target.value)}
                    placeholder="+256 7XX XXX XXX"
                  />
                </label>
                <label className="sell-field">
                  <span>Email (optional)</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmailEdit(e.target.value)}
                    placeholder="you@example.com"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {error && (
          <p className="sell-form-error" role="alert">
            {error}
          </p>
        )}

        <div className="bk-actions">
          {stepIndex > 0 && (
            <button type="button" className="btn-outline bk-back" onClick={back}>
              <IconArrowLeft size={17} aria-hidden /> Back
            </button>
          )}
          <button type="submit" className="btn-primary bk-next" disabled={submitting}>
            {step === "review"
              ? submitting
                ? "Sending…"
                : "Send request"
              : "Next"}
            {step !== "review" && <IconArrowRight size={17} aria-hidden />}
          </button>
        </div>
      </form>
    </div>
  );
}





