"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Mechanic } from "@/lib/types";
import { mechanicServiceTypes } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { fetchJsonCached } from "@/lib/client-cache";
import { useCustomer } from "@/hooks/useCustomer";
import SidebarExplore from "./SidebarExplore";

const PRICE_BANDS = [
  { key: "under-50k", label: "Under UGX 50K", min: 0, max: 50_000 },
  { key: "50k-80k", label: "UGX 50K – 80K", min: 50_000, max: 80_000 },
  { key: "80k-120k", label: "UGX 80K – 120K", min: 80_000, max: 120_000 },
  { key: "120k-plus", label: "UGX 120K +", min: 120_000, max: Infinity },
] as const;

const RATING_OPTIONS = [
  { key: "any", label: "Any rating", min: 0 },
  { key: "4.0", label: "4.0 & up", min: 4.0 },
  { key: "4.5", label: "4.5 & up", min: 4.5 },
  { key: "4.8", label: "4.8 & up (top rated)", min: 4.8 },
] as const;

type SortKey = "featured" | "rating" | "price-asc" | "price-desc" | "jobs";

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

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function MechanicsBrowser({
  initialMechanics,
  department = "mechanics",
}: {
  /** Server-rendered mechanics so the directory paints immediately. */
  initialMechanics?: Mechanic[];
  /** Active department key for the sidebar "Explore" links. */
  department?: string;
}) {
  const customer = useCustomer();
  const [mechanics, setMechanics] = useState<Mechanic[]>(initialMechanics ?? []);
  const [loading, setLoading] = useState(!initialMechanics);
  const [services, setServices] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [priceBands, setPriceBands] = useState<string[]>([]);
  const [minRating, setMinRating] = useState("any");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>("featured");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedMechanic, setSelectedMechanic] = useState("");
  const [serviceType, setServiceType] = useState<string>(mechanicServiceTypes[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<BookingSuccess | null>(null);
  const bookingRef = useRef<HTMLDivElement>(null);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (initialMechanics) return;
    let active = true;
    fetchJsonCached<Mechanic[]>("/api/mechanics", 120000)
      .then((data) => {
        if (active) setMechanics(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setMechanics([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialMechanics]);

  // Search + availability + rating applied first; facet counts read from this set.
  const base = useMemo(() => {
    let result = [...mechanics];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.garage.toLowerCase().includes(q) ||
          m.specialty.toLowerCase().includes(q) ||
          m.location.toLowerCase().includes(q),
      );
    }
    if (availableOnly) {
      result = result.filter((m) => m.available !== false);
    }
    const ratingOpt = RATING_OPTIONS.find((r) => r.key === minRating);
    if (ratingOpt && ratingOpt.min > 0) {
      result = result.filter((m) => m.rating >= ratingOpt.min);
    }
    return result;
  }, [mechanics, search, availableOnly, minRating]);

  const locationOptions = useMemo(() => {
    const set = new Set(mechanics.map((m) => m.location));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [mechanics]);

  const serviceCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of mechanicServiceTypes) {
      counts[s] = base.filter((m) => m.services.includes(s)).length;
    }
    return counts;
  }, [base]);

  const locationCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const loc of locationOptions) {
      counts[loc] = base.filter((m) => m.location === loc).length;
    }
    return counts;
  }, [base, locationOptions]);

  const filtered = useMemo(() => {
    let result = base;
    if (services.length > 0) {
      result = result.filter((m) => m.services.some((s) => services.includes(s)));
    }
    if (locations.length > 0) {
      result = result.filter((m) => locations.includes(m.location));
    }
    if (priceBands.length > 0) {
      result = result.filter((m) =>
        PRICE_BANDS.some(
          (band) =>
            priceBands.includes(band.key) &&
            m.priceFrom >= band.min &&
            m.priceFrom < band.max,
        ),
      );
    }
    const sorted = [...result];
    if (sort === "rating") sorted.sort((a, b) => b.rating - a.rating);
    else if (sort === "price-asc") sorted.sort((a, b) => a.priceFrom - b.priceFrom);
    else if (sort === "price-desc") sorted.sort((a, b) => b.priceFrom - a.priceFrom);
    else if (sort === "jobs") sorted.sort((a, b) => b.jobsDone - a.jobsDone);
    else {
      sorted.sort(
        (a, b) =>
          (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.rating - a.rating,
      );
    }
    return sorted;
  }, [base, services, locations, priceBands, sort]);

  const activeFilterCount =
    services.length +
    locations.length +
    priceBands.length +
    (minRating !== "any" ? 1 : 0) +
    (availableOnly ? 1 : 0) +
    (search.trim() ? 1 : 0);
  const hasFilters = activeFilterCount > 0;

  function toggleService(next: string) {
    const has = services.includes(next);
    setServices(has ? services.filter((s) => s !== next) : [...services, next]);
    if (!has) setServiceType(next);
  }

  function toggleLocation(loc: string) {
    setLocations((prev) =>
      prev.includes(loc) ? prev.filter((l) => l !== loc) : [...prev, loc],
    );
  }

  function togglePriceBand(key: string) {
    setPriceBands((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  function clearFilters() {
    setServices([]);
    setLocations([]);
    setPriceBands([]);
    setMinRating("any");
    setAvailableOnly(false);
    setSearch("");
    setSort("featured");
  }

  function bookWith(mechanic: Mechanic) {
    setSelectedMechanic(mechanic.id);
    const preferred = services.find((s) => mechanic.services.includes(s));
    setServiceType(preferred ?? mechanic.services[0] ?? serviceType);
    setSuccess(null);
    bookingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    setSubmitting(true);
    try {
      const res = await fetch("/api/mechanics/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mechanicId: selectedMechanic || undefined,
          customerName: String(data.get("name") || ""),
          phone: String(data.get("phone") || ""),
          email: String(data.get("email") || "") || undefined,
          vehicle: String(data.get("vehicle") || ""),
          serviceType,
          preferredDate: String(data.get("preferredDate") || ""),
          preferredTime: String(data.get("preferredTime") || TIME_SLOTS[0]),
          serviceLocation: String(data.get("serviceLocation") || "drop_off"),
          notes: String(data.get("notes") || "") || undefined,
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
      setSuccess({
        reference: String(b.id).slice(0, 8).toUpperCase(),
        serviceType: b.serviceType,
        preferredDate: b.preferredDate,
        preferredTime: b.preferredTime,
        mechanicName: b.mechanicName,
      });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mech-section">
      <div className="mp-layout">
        {filtersOpen && (
          <div
            className="mp-sidebar-overlay"
            onClick={() => setFiltersOpen(false)}
            aria-hidden
          />
        )}

        {/* Filter sidebar */}
        <aside
          className={`mp-sidebar${filtersOpen ? " mp-sidebar--open" : ""}`}
          aria-label="Filter mechanics"
        >
          <div className="mp-sidebar__head">
            <strong>Filters</strong>
            {hasFilters && (
              <button type="button" className="mp-sidebar__clear" onClick={clearFilters}>
                Clear all
              </button>
            )}
            <button
              type="button"
              className="mp-sidebar__close"
              onClick={() => setFiltersOpen(false)}
              aria-label="Close filters"
            >
              ✕
            </button>
          </div>

          <details className="mp-filter" open>
            <summary>Service needed</summary>
            <div className="mp-filter__list">
              {mechanicServiceTypes.map((s) => (
                <label key={s} className="mp-check">
                  <input
                    type="checkbox"
                    checked={services.includes(s)}
                    onChange={() => toggleService(s)}
                  />
                  <span className="mp-check__label">{s}</span>
                  <span className="mp-check__count">{serviceCounts[s] ?? 0}</span>
                </label>
              ))}
            </div>
          </details>

          <details className="mp-filter" open>
            <summary>Area / location</summary>
            <div className="mp-filter__list">
              {locationOptions.map((loc) => (
                <label key={loc} className="mp-check">
                  <input
                    type="checkbox"
                    checked={locations.includes(loc)}
                    onChange={() => toggleLocation(loc)}
                  />
                  <span className="mp-check__label">{loc}</span>
                  <span className="mp-check__count">{locationCounts[loc] ?? 0}</span>
                </label>
              ))}
            </div>
          </details>

          <details className="mp-filter" open>
            <summary>From-price</summary>
            <div className="mp-filter__list">
              {PRICE_BANDS.map((band) => (
                <label key={band.key} className="mp-check">
                  <input
                    type="checkbox"
                    checked={priceBands.includes(band.key)}
                    onChange={() => togglePriceBand(band.key)}
                  />
                  <span className="mp-check__label">{band.label}</span>
                </label>
              ))}
            </div>
          </details>

          <details className="mp-filter" open>
            <summary>Rating</summary>
            <div className="mp-filter__list">
              {RATING_OPTIONS.map((opt) => (
                <label key={opt.key} className="mp-check">
                  <input
                    type="radio"
                    name="mech-rating"
                    checked={minRating === opt.key}
                    onChange={() => setMinRating(opt.key)}
                  />
                  <span className="mp-check__label">{opt.label}</span>
                </label>
              ))}
            </div>
          </details>

          <details className="mp-filter" open>
            <summary>Availability</summary>
            <div className="mp-filter__list">
              <label className="mp-check">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                />
                <span className="mp-check__label">Accepting bookings only</span>
              </label>
            </div>
          </details>

          <SidebarExplore active={department} />
        </aside>

        <div className="mp-results">
          <div className="mech-block__head">
            <h2>Trusted mechanics in Kampala</h2>
            <p>
              Verified garages and mobile mechanics — filter by service, area,
              price or rating, then book a slot. Pay the garage after the service.
            </p>
          </div>

          <div className="mp-searchbar" role="search">
            <input
              type="search"
              className="mp-searchbar__input"
              placeholder="Search mechanic, garage or area…"
              aria-label="Search mechanics"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="mp-toolbar">
            <button
              type="button"
              className="mp-filters-btn"
              onClick={() => setFiltersOpen(true)}
            >
              Filters
              {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>
            <select
              className="inventory-select"
              aria-label="Sort mechanics"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
            >
              <option value="featured">Top rated first</option>
              <option value="rating">Highest rated</option>
              <option value="price-asc">From-price: low → high</option>
              <option value="price-desc">From-price: high → low</option>
              <option value="jobs">Most jobs done</option>
            </select>
            {hasFilters && (
              <button type="button" className="inv-clear-btn" onClick={clearFilters}>
                ✕ Clear filters
              </button>
            )}
          </div>

          <div className="mp-results-line">
            <span>
              Showing <strong>{filtered.length}</strong> mechanic
              {filtered.length !== 1 ? "s" : ""}
              {services.length > 0 ? ` for ${services.join(" or ")}` : ""}
            </span>
          </div>

          {loading ? (
            <div className="mp-loading-grid">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="mp-loading-card" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="mp-empty">
              <p>No mechanics match those filters right now.</p>
              <button type="button" className="btn-outline" onClick={clearFilters}>
                Show all mechanics
              </button>
            </div>
          ) : (
            <div className="mech-grid">
              {filtered.map((m) => (
                <MechanicCard key={m.id} mechanic={m} onBook={() => bookWith(m)} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Booking */}
      <div className="mech-booking" id="book" ref={bookingRef}>
        {success ? (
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
                onClick={() => setSuccess(null)}
              >
                Book another service
              </button>
              <a
                href={`tel:${SITE.phoneTel}`}
                className="car-modal__cta-btn car-modal__cta-btn--outline"
              >
                Call {SITE.phoneDisplay}
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="mech-block__head">
              <h2>Book a mechanic</h2>
              <p>
                Tell us what you drive and when works — we confirm the slot and
                price before any work starts.
              </p>
            </div>
            <form className="sell-form-card" key={customer?.id ?? "guest"} onSubmit={handleSubmit}>
              <div className="sell-form-grid">
                <label className="sell-field">
                  <span>Your name</span>
                  <input name="name" placeholder="Full name" defaultValue={customer?.name ?? ""} required minLength={2} />
                </label>
                <label className="sell-field">
                  <span>Phone number</span>
                  <input type="tel" name="phone" placeholder="+256 7XX XXX XXX" defaultValue={customer?.phone ?? ""} required minLength={9} />
                </label>
                <label className="sell-field">
                  <span>Vehicle</span>
                  <input name="vehicle" placeholder="e.g. Toyota RAV4 · UBA 123A" required minLength={3} />
                </label>
                <label className="sell-field">
                  <span>Email (optional)</span>
                  <input type="email" name="email" placeholder="you@example.com" defaultValue={customer?.email ?? ""} />
                </label>
                <label className="sell-field">
                  <span>Service needed</span>
                  <select value={serviceType} onChange={(e) => setServiceType(e.target.value)}>
                    {mechanicServiceTypes.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="sell-field">
                  <span>Mechanic</span>
                  <select
                    value={selectedMechanic}
                    onChange={(e) => setSelectedMechanic(e.target.value)}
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
                <label className="sell-field">
                  <span>Preferred date</span>
                  <input type="date" name="preferredDate" min={today} defaultValue={today} required />
                </label>
                <label className="sell-field">
                  <span>Preferred time</span>
                  <select name="preferredTime" defaultValue={TIME_SLOTS[0]}>
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="sell-field">
                  <span>Where?</span>
                  <select name="serviceLocation" defaultValue="drop_off">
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
        )}
      </div>

      {/* How it works */}
      <div className="sell-steps mech-how">
        <div className="sell-step">
          <span className="sell-step__num">01</span>
          <h3>Choose a service</h3>
          <p>
            Pick what your car needs or filter by area and budget, then compare
            verified mechanics.
          </p>
        </div>
        <div className="sell-step">
          <span className="sell-step__num">02</span>
          <h3>Book a slot</h3>
          <p>
            Send your preferred date and time. We confirm the price and
            appointment by phone.
          </p>
        </div>
        <div className="sell-step">
          <span className="sell-step__num">03</span>
          <h3>Drop off or get picked up</h3>
          <p>
            Take the car to the garage or choose mobile pickup — pay the garage
            after the work.
          </p>
        </div>
      </div>

    </section>
  );
}

function MechanicCard({
  mechanic,
  onBook,
}: {
  mechanic: Mechanic;
  onBook: () => void;
}) {
  const available = mechanic.available !== false;
  return (
    <article className={`mech-card${available ? "" : " mech-card--unavailable"}`}>
      <div className="mech-card__head">
        <div className="mech-avatar" aria-hidden>
          {initials(mechanic.name)}
        </div>
        <div className="mech-card__id">
          <h3 className="mech-name">{mechanic.name}</h3>
          <p className="mech-garage">{mechanic.garage}</p>
        </div>
        {mechanic.featured && (
          <span className="mp-badge mp-badge--sale mech-top-badge">Top rated</span>
        )}
      </div>

      <div className="mech-rating">
        <span className="mech-stars" aria-hidden>
          {"★".repeat(Math.max(0, Math.round(mechanic.rating)))}
        </span>
        <strong>{mechanic.rating.toFixed(1)}</strong>
        <span>
          ({mechanic.reviews} reviews) · {mechanic.jobsDone.toLocaleString("en-US")}{" "}
          jobs
        </span>
      </div>

      <p className="mech-specialty">{mechanic.specialty}</p>

      <div className="mp-card__specs">
        {mechanic.services.slice(0, 3).map((s) => (
          <span key={s}>{s}</span>
        ))}
        {mechanic.services.length > 3 && (
          <span>+{mechanic.services.length - 3} more</span>
        )}
      </div>

      <p className="mech-location">Serves {mechanic.location}</p>

      <div className="mech-card__footer">
        <div>
          <span className="mech-price-label">From</span>
          <strong className="mech-price">{formatUGX(mechanic.priceFrom)}</strong>
        </div>
        <button
          type="button"
          className="btn-primary mech-book-btn"
          onClick={onBook}
          disabled={!available}
        >
          {available ? "Book service" : "Unavailable"}
        </button>
      </div>
    </article>
  );
}
