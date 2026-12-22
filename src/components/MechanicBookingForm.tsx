"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import type { Mechanic } from "@/lib/types";
import { mechanicServiceTypes } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { mechanicHref } from "@/lib/slug";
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

type BookingSuccess = {
  reference: string;
  serviceType: string;
  preferredDate: string;
  preferredTime: string;
  mechanicName?: string;
};

type LastBooking = {
  id: string;
  vehicle: string;
  serviceType: string;
  preferredDate: string;
};

/**
 * Shared mechanic booking form (directory quick-book + mechanic profile page).
 * For a signed-in customer the contact details, vehicle and pickup/drop-off
 * default are prefilled from the session and their last booking — all editable.
 */
export default function MechanicBookingForm({
  mechanics,
  selectedMechanic,
  onSelectMechanic,
  serviceType,
  onServiceTypeChange,
  lockMechanic = false,
  title,
  blurb,
  resetSignal,
}: {
  /** Mechanics selectable in the form (all for the directory, just one on a profile). */
  mechanics: Mechanic[];
  /** Chosen mechanic id ("" = any available mechanic). */
  selectedMechanic: string;
  onSelectMechanic: (id: string) => void;
  serviceType: string;
  onServiceTypeChange: (service: string) => void;
  /** Profile page: the mechanic is fixed and the picker is hidden. */
  lockMechanic?: boolean;
  title: string;
  blurb: string;
  /** Change this value to clear a previous confirmation (e.g. another mechanic picked). */
  resetSignal?: number;
}) {
  const customer = useCustomer();
  const pathname = usePathname();
  // `null` = follow the signed-in customer's saved detail; a string = the
  // visitor edited (or typed as a guest) and their value wins.
  const [nameEdit, setNameEdit] = useState<string | null>(null);
  const [phoneEdit, setPhoneEdit] = useState<string | null>(null);
  const [emailEdit, setEmailEdit] = useState<string | null>(null);
  const [editContact, setEditContact] = useState(false);
  const [vehicleEdit, setVehicleEdit] = useState<string | null>(null);
  const [lastVehicle, setLastVehicle] = useState("");
  const [preferredDate, setPreferredDate] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const [preferredTime, setPreferredTime] = useState(TIME_SLOTS[0]);
  const [locationChoice, setLocationChoice] = useState<
    "drop_off" | "pickup" | null
  >(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successState, setSuccessState] = useState<{
    reset: number | undefined;
    data: BookingSuccess;
  } | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  const mechanic = mechanics.find((m) => m.id === selectedMechanic) ?? null;
  const mobile = mechanic ? isMobileMechanic(mechanic) : false;

  // Prefill the vehicle from the customer's most recent mechanic booking.
  useEffect(() => {
    if (!customer) return;
    let active = true;
    fetchJsonCachedOptional<{ bookings: LastBooking[] }>(
      "/api/mechanics/bookings",
      { bookings: [] },
      30000,
    )
      .then((json) => {
        if (!active) return;
        const last = Array.isArray(json.bookings) ? json.bookings[0] : undefined;
        if (last?.vehicle) setLastVehicle(last.vehicle);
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
  // Mobile garages travel to the customer: default to pickup until they choose.
  const serviceLocation: "drop_off" | "pickup" =
    locationChoice ?? (mobile ? "pickup" : "drop_off");
  const success =
    successState && successState.reset === resetSignal ? successState.data : null;
  const loginHref = `/login?next=${encodeURIComponent(`${pathname}#book`)}`;

  const serviceOptions =
    lockMechanic && mechanic && mechanic.services.length > 0
      ? [...mechanic.services]
      : [...mechanicServiceTypes];
  if (!serviceOptions.includes(serviceType)) serviceOptions.unshift(serviceType);

  const contactEdited =
    nameEdit !== null || phoneEdit !== null || emailEdit !== null;
  const showContactSummary = Boolean(customer) && !editContact && !contactEdited;
  const vehicleFromLastBooking = Boolean(lastVehicle) && vehicle === lastVehicle;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/mechanics/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mechanicId: selectedMechanic || undefined,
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
            : "Booking failed. Please try again.",
        );
        return;
      }
      const b = json.booking;
      setSuccessState({
        reset: resetSignal,
        data: {
          reference: String(b.id).slice(0, 8).toUpperCase(),
          serviceType: b.serviceType,
          preferredDate: b.preferredDate,
          preferredTime: b.preferredTime,
          mechanicName: b.mechanicName,
        },
      });
      invalidateClientCache("/api/mechanics/bookings");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="sell-success">
        <h3>Mechanic booked ✓</h3>
        <p>
          Your <strong>{success.serviceType}</strong> is requested for{" "}
          <strong>{success.preferredDate}</strong> ({success.preferredTime})
          {success.mechanicName ? (
            <>
              {" "}with <strong>{success.mechanicName}</strong>
            </>
          ) : null}
          . We&apos;ll confirm the slot and price by phone within 2 hours.
        </p>
        <div className="booking-success__ref">
          Reference: {success.reference}
        </div>
        <div className="car-modal__cta-row" style={{ marginTop: "1rem" }}>
          <button
            type="button"
            className="btn-primary car-modal__cta-btn"
            onClick={() => {
              setSuccessState(null);
              setNotes("");
            }}
          >
            Book another service
          </button>
          {customer && (
            <Link
              href="/account?tab=services"
              className="car-modal__cta-btn car-modal__cta-btn--outline"
            >
              View in My Garage
            </Link>
          )}
          <a
            href={`tel:${SITE.phoneTel}`}
            className="car-modal__cta-btn car-modal__cta-btn--outline"
          >
            Call {SITE.phoneDisplay}
          </a>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="mech-block__head">
        <h2>{title}</h2>
        <p>{blurb}</p>
      </div>
      <form className="sell-form-card" onSubmit={handleSubmit}>
        {mechanic && (
          <div className="mech-booking-context">
            <div className="mech-avatar" aria-hidden>
              {initials(mechanic.name)}
            </div>
            <div className="mech-booking-context__id">
              <strong>{mechanic.name}</strong>
              <span>
                {mechanic.garage} · {mechanic.rating.toFixed(1)} ★ (
                {mechanic.reviews} reviews) · from {formatUGX(mechanic.priceFrom)}
              </span>
            </div>
            <div className="mech-booking-context__actions">
              <Link
                href={mechanicHref(mechanic.name, mechanic.id)}
                className="mech-context-change"
              >
                View profile
              </Link>
            </div>
          </div>
        )}

        <div className="sell-form-grid">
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
            <>
              <label className="sell-field">
                <span>Your name</span>
                <input
                  name="name"
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setNameEdit(e.target.value)}
                  required
                  minLength={2}
                />
              </label>
              <label className="sell-field">
                <span>Phone number</span>
                <input
                  type="tel"
                  name="phone"
                  placeholder="+256 7XX XXX XXX"
                  value={phone}
                  onChange={(e) => setPhoneEdit(e.target.value)}
                  required
                  minLength={9}
                />
              </label>
              <label className="sell-field">
                <span>Email (optional)</span>
                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmailEdit(e.target.value)}
                />
              </label>
              {customer && editContact && (
                <p className="sell-field sell-field--full mech-signin-hint">
                  <button
                    type="button"
                    className="mech-context-change"
                    onClick={() => {
                      setEditContact(false);
                      setNameEdit(null);
                      setPhoneEdit(null);
                      setEmailEdit(null);
                    }}
                  >
                    Use my account details
                  </button>
                </p>
              )}
              {!customer && (
                <p className="sell-field sell-field--full mech-signin-hint">
                  Already have an account?{" "}
                  <Link href={loginHref} className="mech-context-change">
                    Sign in
                  </Link>{" "}
                  to fill your details automatically.
                </p>
              )}
            </>
          )}

          <label className="sell-field">
            <span>
              Vehicle
              {vehicleFromLastBooking && (
                <em className="mech-field-hint"> · from your last booking</em>
              )}
            </span>
            <input
              name="vehicle"
              placeholder="e.g. Toyota RAV4 · UBA 123A"
              value={vehicle}
              onChange={(e) => setVehicleEdit(e.target.value)}
              required
              minLength={3}
            />
          </label>

          <label className="sell-field">
            <span>Service needed</span>
            <select
              value={serviceType}
              onChange={(e) => onServiceTypeChange(e.target.value)}
            >
              {serviceOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          {!lockMechanic && (
            <label className="sell-field">
              <span>Mechanic</span>
              <select
                value={selectedMechanic}
                onChange={(e) => onSelectMechanic(e.target.value)}
              >
                <option value="">Any available mechanic</option>
                {mechanics
                  .filter((m) => m.available !== false)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.garage} (from {formatUGX(m.priceFrom)})
                    </option>
                  ))}
              </select>
            </label>
          )}

          <label className="sell-field">
            <span>Preferred date</span>
            <input
              type="date"
              name="preferredDate"
              min={today}
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              required
            />
          </label>

          <label className="sell-field">
            <span>Preferred time</span>
            <select
              name="preferredTime"
              value={preferredTime}
              onChange={(e) => setPreferredTime(e.target.value)}
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </label>

          <label className="sell-field">
            <span>
              Where?
              {mobile && <em className="mech-field-hint"> · mobile service</em>}
            </span>
            <select
              name="serviceLocation"
              value={serviceLocation}
              onChange={(e) =>
                setLocationChoice(e.target.value as "drop_off" | "pickup")
              }
            >
              <option value="drop_off">Drop off at the garage</option>
              <option value="pickup">Pick up from my location</option>
            </select>
          </label>

          <label className="sell-field sell-field--full">
            <span>Notes (optional)</span>
            <textarea
              name="notes"
              rows={2}
              placeholder="Symptoms, sounds, warning lights, preferred garage…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
            {submitting ? "Booking…" : "Request booking ↗"}
          </button>
        </div>
        <p className="sell-note">
          No payment now — you pay the garage after the service. &ldquo;From&rdquo;
          prices are estimates; the mechanic confirms the final quote before
          starting.
        </p>
      </form>
    </>
  );
}
