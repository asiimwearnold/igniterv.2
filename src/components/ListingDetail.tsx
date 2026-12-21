"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  IconGitCompare,
  IconHeart,
  IconShoppingCart,
} from "@tabler/icons-react";
import type { ListingDetailData } from "@/lib/listing-detail";
import type { Review } from "@/lib/types";
import { useSubmitForm } from "@/hooks/useSubmitForm";
import { SITE, whatsappMessage } from "@/lib/site";
import {
  calcRentalDays,
  calcRentalTotal,
  formatRate,
  formatUGX,
} from "@/lib/pricing";
import { listingHref } from "@/lib/slug";
import {
  equipmentYearRange,
  formatImportDate,
} from "@/lib/equipment";
import PageSidebarLayout from "./PageSidebarLayout";
import {
  evaluateInspection,
  inspectionGradeLabels,
} from "@/lib/inspection-standard";
import {
  fetchJsonCachedOptional,
  invalidateClientCache,
} from "@/lib/client-cache";
import { useCart } from "@/context/CartContext";
import { useCompare } from "@/context/CompareContext";
import FormToast from "./FormToast";

type Tab = "overview" | "buy" | "rent" | "reviews";

export default function ListingDetail({ listing }: { listing: ListingDetailData }) {
  const [activeImg, setActiveImg] = useState(0);
  const [tab, setTab] = useState<Tab>("overview");
  const [saved, setSaved] = useState(false);
  const [cartMsg, setCartMsg] = useState("");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [meName, setMeName] = useState<string | null>(null);
  const { addItem } = useCart();
  const {
    has: inCompareList,
    toggle: toggleCompare,
    isFull,
  } = useCompare();
  const inCompare = inCompareList(listing.id);

  const images = listing.images.length ? listing.images : [listing.imageUrl];
  const href = listingHref(listing.name, listing.id);
  const tabs: Tab[] = [
    "overview",
    ...(listing.forSale ? (["buy"] as Tab[]) : []),
    ...(listing.forRent ? (["rent"] as Tab[]) : []),
    "reviews",
  ];

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchJsonCachedOptional<{ reviews: Review[] }>(
        `/api/reviews?targetType=listing&targetId=${encodeURIComponent(listing.id)}`,
        { reviews: [] },
        30000,
      ),
      fetchJsonCachedOptional<{ listingId: string }[]>(
        "/api/account/saved-listings",
        [],
        30000,
      ),
      fetchJsonCachedOptional<{ customer: { name: string } | null }>(
        "/api/auth/customer/me",
        { customer: null },
        3000,
      ),
    ])
      .then(([reviewData, savedData, meData]) => {
        if (!active) return;
        setReviews(Array.isArray(reviewData.reviews) ? reviewData.reviews : []);
        if (Array.isArray(savedData)) {
          setSaved(savedData.some((s) => s.listingId === listing.id));
        }
        setMeName(meData.customer?.name ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [listing.id]);

  const reviewAverage =
    reviews.length > 0
      ? Math.round(
          (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10,
        ) / 10
      : 0;

  function loginRedirect() {
    window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }

  async function toggleSaved() {
    if (saved) {
      const res = await fetch(
        `/api/account/saved-listings?listingId=${encodeURIComponent(listing.id)}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        invalidateClientCache("/api/account/saved-listings");
        setSaved(false);
      }
      return;
    }
    const res = await fetch("/api/account/saved-listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId: listing.id, kind: listing.kind }),
    });
    if (res.status === 401) {
      loginRedirect();
      return;
    }
    if (res.ok) {
      invalidateClientCache("/api/account/saved-listings");
      setSaved(true);
    }
  }

  function addToCart() {
    addItem({
      id: listing.id,
      kind: listing.kind,
      name: listing.name,
      priceValue: listing.priceValue,
      priceLabel: listing.price,
      imageUrl: listing.imageUrl,
      href,
    });
    setCartMsg("Added to cart.");
  }

  const whatsappText = `Hi Ignite RV, I'm interested in the ${listing.name} on your marketplace.`;

  const backHref =
    listing.kind === "equipment"
      ? "/equipment"
      : listing.forRent && !listing.forSale
        ? "/marketplace?mode=rent"
        : "/marketplace";

  return (
    <div className="listing-page">
      <PageSidebarLayout
        active={listing.kind === "equipment" ? "equipment" : "marketplace"}
      >
      <Link href={backHref} className="listing-back">
        {listing.kind === "equipment"
          ? "← Back to parts store"
          : "← Back to marketplace"}
      </Link>

      <div className="listing-grid">
        {/* ── Gallery ── */}
        <div className="listing-gallery">
          <div className="listing-main-img">
            <Image
              src={images[activeImg]}
              alt={`${listing.name} — photo ${activeImg + 1}`}
              fill
              sizes="(max-width: 960px) 100vw, 55vw"
              priority
            />
          </div>
          {images.length > 1 && (
            <div className="listing-thumbs">
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  className={`listing-thumb${activeImg === i ? " active" : ""}`}
                  onClick={() => setActiveImg(i)}
                  aria-label={`Photo ${i + 1}`}
                >
                  <Image src={src} alt="" fill sizes="84px" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Info ── */}
        <div className="listing-info">
          <div className="listing-badges">
            <span className="mp-badge">
              {listing.kind === "car" ? "Car" : "Parts"} · {listing.categoryLabel}
            </span>
            <span className="mp-badge">
              {listing.condition === "new" ? "Brand New" : "Pre-owned"}
            </span>
            {listing.kind === "equipment" ? (
              listing.available && (
                <span className="mp-badge mp-badge--sale">In Stock</span>
              )
            ) : (
              listing.forSale && <span className="mp-badge mp-badge--sale">For Sale</span>
            )}
            {listing.forRent && <span className="mp-badge mp-badge--rent">For Rent</span>}
            {listing.featured && <span className="mp-badge">Featured</span>}
            {!listing.available && (
              <span className="mp-badge mp-badge--sold">Sold / Unavailable</span>
            )}
          </div>

          <div>
            <h1 className="listing-title">{listing.name}</h1>
            <p className="listing-sub">{listing.subtitle}</p>
          </div>

          <div className="listing-price-row">
            {listing.forSale ? (
              <>
                <span className="listing-price">{listing.price}</span>
                <span className="listing-price__note">Buy outright</span>
              </>
            ) : (
              <span className="listing-price">Available to rent</span>
            )}
          </div>

          {listing.forRent && listing.dailyRate ? (
            <div className="listing-rates">
              <div className="listing-rate-card">
                <strong>{formatRate(listing.dailyRate)}</strong>
                <span>Daily rate</span>
              </div>
              {listing.weeklyRate ? (
                <div className="listing-rate-card">
                  <strong>{formatRate(listing.weeklyRate, "/week")}</strong>
                  <span>7-day rate</span>
                </div>
              ) : null}
              {listing.rentalDeposit ? (
                <div className="listing-rate-card">
                  <strong>{formatUGX(listing.rentalDeposit)}</strong>
                  <span>Refundable deposit</span>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Quick actions */}
          <div className="listing-actions">
            {listing.kind === "equipment" && listing.forSale && (
              <button
                type="button"
                className="btn-primary listing-actions__cart"
                onClick={addToCart}
                disabled={!listing.available}
              >
                <IconShoppingCart size={16} stroke={2} aria-hidden />
                Add to cart
              </button>
            )}
            <button
              type="button"
              className={`listing-toggle${saved ? " active" : ""}`}
              aria-pressed={saved}
              onClick={toggleSaved}
            >
              <IconHeart size={16} stroke={2} aria-hidden />
              {saved ? "Saved" : "Save"}
            </button>
            <button
              type="button"
              className={`listing-toggle${inCompare ? " active" : ""}`}
              aria-pressed={inCompare}
              disabled={!inCompare && isFull}
              onClick={() =>
                toggleCompare({
                  id: listing.id,
                  kind: listing.kind,
                  name: listing.name,
                  imageUrl: listing.imageUrl,
                  href,
                })
              }
            >
              <IconGitCompare size={16} stroke={2} aria-hidden />
              {inCompare ? "In compare" : "Compare"}
            </button>
          </div>
          {cartMsg && (
            <p className="listing-cart-msg" role="status">
              {cartMsg}{" "}
              <Link href="/cart" className="service-link" style={{ marginTop: 0 }}>
                View cart →
              </Link>
            </p>
          )}

          {/* Tabs */}
          <div className="listing-tabs" role="tablist">
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                className={`listing-tab${tab === t ? " active" : ""}`}
                onClick={() => setTab(t)}
              >
                {t === "overview"
                  ? "Overview"
                  : t === "buy"
                    ? listing.kind === "equipment"
                      ? "Ask about this part"
                      : "Buy inquiry"
                    : t === "rent"
                      ? "Book rental"
                      : `Reviews${reviews.length ? ` (${reviews.length})` : ""}`}
              </button>
            ))}
          </div>

          <div className="listing-panel">
            {tab === "overview" && (
              <OverviewPanel
                listing={listing}
                onBuy={() => listing.forSale && setTab("buy")}
                onRent={() => listing.forRent && setTab("rent")}
              />
            )}
            {tab === "buy" && <BuyTab listing={listing} />}
            {tab === "rent" && listing.forRent && <BookingForm listing={listing} />}
            {tab === "reviews" && (
              <ReviewsSection
                listing={listing}
                reviews={reviews}
                average={reviewAverage}
                meName={meName}
                onReviews={setReviews}
                onLogin={loginRedirect}
              />
            )}
          </div>

          <a
            href={whatsappMessage(whatsappText)}
            className="car-modal__wa-btn"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span aria-hidden>💬</span>
            WhatsApp about this {listing.kind === "car" ? "car" : "item"}
          </a>
          <p className="car-modal__phone-line">
            Or call us: <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a>
          </p>
        </div>
      </div>
      </PageSidebarLayout>
    </div>
  );
}

function OverviewPanel({
  listing,
  onBuy,
  onRent,
}: {
  listing: ListingDetailData;
  onBuy: () => void;
  onRent: () => void;
}) {
  const inspectionEval = listing.inspection
    ? evaluateInspection(listing.inspection)
    : null;
  return (
    <>
      {listing.description && <p className="listing-desc">{listing.description}</p>}

      {listing.highlights && listing.highlights.length > 0 && (
        <ul className="listing-highlights">
          {listing.highlights.map((h) => (
            <li key={h}>
              <span className="car-modal__check" aria-hidden>✓</span>
              {h}
            </li>
          ))}
        </ul>
      )}

      {listing.kind === "equipment" && listing.fitmentNotes && (
        <p className="listing-desc">
          <strong>Fitment:</strong> {listing.fitmentNotes}
        </p>
      )}

      {listing.inspection && inspectionEval && (
        <div className="inspection-card">
          <div className="inspection-card__head">
            <div>
              <span className="inspection-card__label">Ignite RV inspection</span>
              <strong className="inspection-card__score">
                {inspectionEval.score}/100
              </strong>{" "}
              <span
                className={`inspection-grade inspection-grade--${inspectionEval.grade}`}
              >
                {inspectionGradeLabels[inspectionEval.grade]}
              </span>
            </div>
            <span className="inspection-card__meta">
              {listing.inspection.inspectedBy} · {listing.inspection.inspectedAt}
            </span>
          </div>
          <ul className="inspection-list">
            {listing.inspection.items.map((item) => (
              <li key={item.label} className={item.passed ? "passed" : "failed"}>
                <span aria-hidden>{item.passed ? "✓" : "✕"}</span>
                {item.label}
              </li>
            ))}
          </ul>
          {listing.inspection.notes && (
            <p className="inspection-note">{listing.inspection.notes}</p>
          )}
        </div>
      )}

      <div className="listing-spec-grid">
        {listing.kind === "equipment" && (
          <>
            {(listing.vehicleMake || listing.vehicleModel) && (
              <div className="listing-spec">
                <span>Fits</span>
                {[listing.vehicleMake, listing.vehicleModel]
                  .filter(Boolean)
                  .join(" ")}
              </div>
            )}
            {listing.vehicleType && (
              <div className="listing-spec">
                <span>Vehicle type</span>
                {listing.vehicleType}
              </div>
            )}
            {equipmentYearRange(listing) && (
              <div className="listing-spec">
                <span>Model years</span>
                {equipmentYearRange(listing)}
              </div>
            )}
            {listing.brand && (
              <div className="listing-spec">
                <span>Brand</span>
                {listing.brand}
              </div>
            )}
            {listing.partNumber && (
              <div className="listing-spec">
                <span>Part no.</span>
                {listing.partNumber}
              </div>
            )}
            {listing.importDate && (
              <div className="listing-spec">
                <span>Imported</span>
                {formatImportDate(listing.importDate)}
              </div>
            )}
            {listing.countryOfOrigin && (
              <div className="listing-spec">
                <span>Origin</span>
                {listing.countryOfOrigin}
              </div>
            )}
            {listing.warranty && (
              <div className="listing-spec">
                <span>Warranty</span>
                {listing.warranty}
              </div>
            )}
          </>
        )}
        {listing.year && (
          <div className="listing-spec">
            <span>Year</span>
            {listing.year}
          </div>
        )}
        {listing.color && (
          <div className="listing-spec">
            <span>Colour</span>
            {listing.color}
          </div>
        )}
        {listing.mileage && (
          <div className="listing-spec">
            <span>Mileage</span>
            {listing.mileage}
          </div>
        )}
        <div className="listing-spec">
          <span>Type</span>
          {listing.categoryLabel}
        </div>
        {typeof listing.stock === "number" && (
          <div className="listing-spec">
            <span>In stock</span>
            {listing.stock} unit{listing.stock !== 1 ? "s" : ""}
          </div>
        )}
        {listing.specs.map((s) => (
          <div className="listing-spec" key={s}>
            <span>Spec</span>
            {s}
          </div>
        ))}
      </div>

      <div className="car-modal__cta-row">
        {listing.forSale && (
          <button
            type="button"
            className="btn-primary car-modal__cta-btn"
            onClick={onBuy}
          >
            {listing.kind === "equipment" ? "Ask about this part" : "Inquire to buy"}
          </button>
        )}
        {listing.forRent && (
          <button
            type="button"
            className="car-modal__cta-btn car-modal__cta-btn--outline"
            onClick={onRent}
          >
            Book a rental
          </button>
        )}
      </div>
    </>
  );
}

function BuyTab({ listing }: { listing: ListingDetailData }) {
  const { submit, loading, toast, dismissToast } = useSubmitForm();
  const formRef = useRef<HTMLFormElement>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const ok = await submit({
      type: listing.kind === "car" ? "car_inquiry" : "equipment_inquiry",
      name: String(data.get("name")),
      phone: String(data.get("phone")),
      email: String(data.get("email") || "") || undefined,
      message: String(data.get("message") || "") || undefined,
      metadata: {
        intent: "buy",
        itemId: listing.id,
        item: listing.name,
        price: listing.price,
      },
    });
    if (ok) formRef.current?.reset();
  }

  return (
    <form className="car-modal__form" onSubmit={handleSubmit} ref={formRef}>
      <p className="car-modal__form-intro">
        {listing.kind === "equipment" ? (
          <>
            Questions about the <strong>{listing.name}</strong>? Leave your
            details and an agent will reply. To order now, use{" "}
            <strong>Add to cart</strong> and check out — your order is tracked
            in your account.
          </>
        ) : (
          <>
            Ready to buy the <strong>{listing.name}</strong>? Leave your details
            and an agent will call you back within the hour to arrange
            inspection and paperwork.
          </>
        )}
      </p>
      {toast && (
        <FormToast type={toast.type} message={toast.message} onDismiss={dismissToast} />
      )}
      <div className="car-modal__form-row">
        <input type="text" name="name" placeholder="Your full name" required />
        <input type="tel" name="phone" placeholder="Phone number" required />
      </div>
      <input type="email" name="email" placeholder="Email (optional)" />
      <textarea
        name="message"
        rows={3}
        defaultValue={`I'd like to buy the ${listing.name} (${listing.price}). Please contact me.`}
      />
      <button type="submit" className="btn-primary" disabled={loading}>
        {loading ? "Sending…" : "Send purchase inquiry ↗"}
      </button>
    </form>
  );
}

type BookingResult = {
  id: string;
  startDate: string;
  endDate: string;
  days: number;
  total: number;
  deposit: number;
  status: string;
};

function BookingForm({ listing }: { listing: ListingDetailData }) {
  const dailyRate = listing.dailyRate ?? 0;
  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState<BookingResult | null>(null);

  const days = calcRentalDays(startDate, endDate);
  const estimate = calcRentalTotal(days, dailyRate, listing.weeklyRate);

  function handleStartChange(value: string) {
    setStartDate(value);
    if (endDate < value) setEndDate(value);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "car_rental",
          itemId: listing.id,
          customerName: String(data.get("name") || ""),
          phone: String(data.get("phone") || ""),
          email: String(data.get("email") || "") || undefined,
          startDate,
          endDate,
          pickupLocation: String(data.get("pickupLocation") || "") || undefined,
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
      setConfirmed(json.booking as BookingResult);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    const ref = confirmed.id.slice(0, 8).toUpperCase();
    return (
      <div className="booking-success">
        <h4>Booking request received ✓</h4>
        <p>
          We&apos;ve reserved <strong>{listing.name}</strong> for{" "}
          {confirmed.startDate} to {confirmed.endDate} ({confirmed.days} day
          {confirmed.days !== 1 ? "s" : ""}). Our team will confirm availability
          and payment by phone.
        </p>
        <div className="booking-success__ref">
          Reference: {ref} · Estimated total {formatUGX(confirmed.total)}
          {confirmed.deposit > 0
            ? ` + ${formatUGX(confirmed.deposit)} refundable deposit`
            : ""}
        </div>
        <div className="car-modal__cta-row">
          <button
            type="button"
            className="btn-primary car-modal__cta-btn"
            onClick={() => {
              setConfirmed(null);
              setStartDate(today);
              setEndDate(today);
            }}
          >
            Book another date
          </button>
          <a
            href={whatsappMessage(
              `Hi Ignite RV, I just booked the ${listing.name} (ref ${ref}).`,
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
    <form className="car-modal__form" onSubmit={handleSubmit}>
      <p className="car-modal__form-intro">
        Book the <strong>{listing.name}</strong> for your dates. We confirm
        availability within 2 hours.
      </p>
      {error && (
        <p className="sell-form-error" role="alert">
          {error}
        </p>
      )}
      <div className="car-modal__form-row">
        <input type="text" name="name" placeholder="Your full name" required />
        <input type="tel" name="phone" placeholder="Phone number" required />
      </div>
      <input type="email" name="email" placeholder="Email (optional)" />
      <div className="car-modal__form-row">
        <label className="sell-field">
          <span>Pick-up date</span>
          <input
            type="date"
            name="startDate"
            min={today}
            value={startDate}
            onChange={(e) => handleStartChange(e.target.value)}
            required
          />
        </label>
        <label className="sell-field">
          <span>Return date</span>
          <input
            type="date"
            name="endDate"
            min={startDate}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
          />
        </label>
      </div>
      <input
        type="text"
        name="pickupLocation"
        placeholder="Pick-up / delivery location (default: Nakawa showroom)"
      />
      <textarea
        name="notes"
        rows={2}
        placeholder="Anything we should know? (optional)"
      />

      <div className="booking-estimate">
        <div className="booking-estimate__row">
          <span>Daily rate</span>
          <strong>{formatRate(dailyRate)}</strong>
        </div>
        {listing.weeklyRate ? (
          <div className="booking-estimate__row">
            <span>7-day rate</span>
            <strong>{formatRate(listing.weeklyRate, "/week")}</strong>
          </div>
        ) : null}
        <div className="booking-estimate__row">
          <span>Duration</span>
          <strong>
            {days} day{days !== 1 ? "s" : ""}
          </strong>
        </div>
        <div className="booking-estimate__total">
          <span>Estimated rental</span>
          <span>{formatUGX(estimate)}</span>
        </div>
        {listing.rentalDeposit ? (
          <div className="booking-estimate__row">
            <span>Refundable deposit</span>
            <strong>{formatUGX(listing.rentalDeposit)}</strong>
          </div>
        ) : null}
        <p className="booking-estimate__note">
          Final total is confirmed when our team approves your booking. The
          deposit is refunded when the item is returned in good condition.
        </p>
      </div>

      <button type="submit" className="btn-primary" disabled={submitting}>
        {submitting ? "Booking…" : "Request booking ↗"}
      </button>
    </form>
  );
}

function ReviewsSection({
  listing,
  reviews,
  average,
  meName,
  onReviews,
  onLogin,
}: {
  listing: ListingDetailData;
  reviews: Review[];
  average: number;
  meName: string | null;
  onReviews: (reviews: Review[]) => void;
  onLogin: () => void;
}) {
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "listing",
        targetId: listing.id,
        rating,
        title: title.trim() || undefined,
        body: body.trim(),
      }),
    });
    setBusy(false);
    if (res.status === 401) {
      onLogin();
      return;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(typeof json.error === "string" ? json.error : "Could not save your review.");
      return;
    }
    const saved = json.review as Review;
    invalidateClientCache("/api/reviews");
    onReviews([saved, ...reviews.filter((r) => r.customerId !== saved.customerId)]);
    setTitle("");
    setBody("");
    setMsg("Review published — thank you.");
  }

  return (
    <div className="reviews-panel">
      <div className="reviews-summary">
        <strong>{reviews.length > 0 ? average.toFixed(1) : "—"}</strong>
        <span className="mech-stars" aria-hidden>
          {"★".repeat(Math.round(average))}
        </span>
        <span>
          {reviews.length} review{reviews.length !== 1 ? "s" : ""}
        </span>
      </div>

      {reviews.length === 0 ? (
        <p className="reviews-empty">
          No reviews yet — be the first to share your experience.
        </p>
      ) : (
        <ul className="reviews-list">
          {reviews.map((review) => (
            <li key={review.id} className="review-item">
              <div className="review-item__head">
                <strong>{review.customerName}</strong>
                <span className="mech-stars" aria-hidden>
                  {"★".repeat(review.rating)}
                </span>
                <span>
                  {new Date(review.createdAt).toLocaleDateString("en-UG", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
              {review.title && <p className="review-item__title">{review.title}</p>}
              <p className="review-item__body">{review.body}</p>
            </li>
          ))}
        </ul>
      )}

      {meName ? (
        <form className="car-modal__form review-form" onSubmit={submit}>
          <p className="car-modal__form-intro">
            Reviewing as <strong>{meName}</strong>. Submitting again updates your review.
          </p>
          <label className="sell-field">
            <span>Rating</span>
            <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} star{n > 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </label>
          <input
            type="text"
            name="title"
            placeholder="Headline (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
          />
          <textarea
            name="body"
            rows={3}
            placeholder={`Share your experience with the ${listing.name}…`}
            required
            minLength={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          {msg && (
            <p
              className={msg.startsWith("Review") ? "sell-note" : "sell-form-error"}
              role="status"
            >
              {msg}
            </p>
          )}
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Publish review ↗"}
          </button>
        </form>
      ) : (
        <div className="review-signin">
          <p className="car-modal__form-intro">Sign in to write a review.</p>
          <button type="button" className="btn-outline" onClick={onLogin}>
            Sign in to review
          </button>
        </div>
      )}
    </div>
  );
}


