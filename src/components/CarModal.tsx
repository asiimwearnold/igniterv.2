"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import type { CarRecord } from "@/lib/types";
import { useSubmitForm } from "@/hooks/useSubmitForm";
import FormToast from "./FormToast";
import { SITE, whatsappMessage } from "@/lib/site";
import { formatRate } from "@/lib/pricing";
import { listingHref } from "@/lib/slug";

type Tab = "overview" | "inquire" | "testdrive";

interface CarModalProps {
  car: CarRecord;
  onClose: () => void;
}

export default function CarModal({ car, onClose }: CarModalProps) {
  const [activeImg, setActiveImg] = useState(0);
  const [tab, setTab] = useState<Tab>("overview");
  const [showVideo, setShowVideo] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  const images = car.images?.length ? car.images : [car.imageUrl];

  // Lock body scroll
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Trap focus inside the modal
  useEffect(() => {
    const modal = modalRef.current;
    if (!modal) return;

    const focusable = Array.from(
      modal.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    first?.focus();

    function onTab(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }

    document.addEventListener("keydown", onTab);
    return () => document.removeEventListener("keydown", onTab);
  }, []);

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Close on overlay click
  function handleOverlayClick(e: React.MouseEvent) {
    if (e.target === overlayRef.current) onClose();
  }

  // Keyboard gallery navigation
  function handleGalleryKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight") setActiveImg((i) => (i + 1) % images.length);
    if (e.key === "ArrowLeft") setActiveImg((i) => (i - 1 + images.length) % images.length);
  }

  const whatsappText = `Hi Ignite RV, I'm interested in the ${car.name} (${car.price}). Can you share more details?`;

  return (
    <div
      className="car-modal-overlay"
      ref={overlayRef}
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-label={`${car.name} details`}
    >
      <div className="car-modal" ref={modalRef}>
        {/* ── Close button ── */}
        <button
          type="button"
          className="car-modal__close"
          onClick={onClose}
          aria-label="Close"
        >
          ✕
        </button>

        <div className="car-modal__layout">
          {/* ── LEFT: Gallery ── */}
          <div className="car-modal__gallery">
            {/* Main image */}
            <div
              className="car-modal__main-img"
              tabIndex={0}
              onKeyDown={handleGalleryKey}
              aria-label="Vehicle gallery — use arrow keys to navigate"
            >
              {showVideo && car.videoUrl ? (
                <iframe
                  src={car.videoUrl}
                  title={`${car.name} video`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="car-modal__video"
                />
              ) : (
                <>
                  <Image
                    src={images[activeImg]}
                    alt={`${car.name} — photo ${activeImg + 1}`}
                    fill
                    sizes="(max-width: 900px) 100vw, 55vw"
                    className="car-modal__img"
                    priority
                  />
                  {/* Prev / Next arrows */}
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="car-modal__arrow car-modal__arrow--prev"
                        onClick={() => setActiveImg((i) => (i - 1 + images.length) % images.length)}
                        aria-label="Previous photo"
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        className="car-modal__arrow car-modal__arrow--next"
                        onClick={() => setActiveImg((i) => (i + 1) % images.length)}
                        aria-label="Next photo"
                      >
                        ›
                      </button>
                    </>
                  )}
                  {/* Photo counter */}
                  <div className="car-modal__img-counter">
                    {activeImg + 1} / {images.length}
                  </div>
                </>
              )}
            </div>

            {/* Thumbnails + video toggle */}
            <div className="car-modal__thumbs">
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  className={`car-modal__thumb${activeImg === i && !showVideo ? " active" : ""}`}
                  onClick={() => { setActiveImg(i); setShowVideo(false); }}
                  aria-label={`Photo ${i + 1}`}
                >
                  <Image src={src} alt="" fill sizes="80px" className="car-modal__thumb-img" />
                </button>
              ))}
              {car.videoUrl && (
                <button
                  type="button"
                  className={`car-modal__thumb car-modal__thumb--video${showVideo ? " active" : ""}`}
                  onClick={() => setShowVideo(true)}
                  aria-label="Watch video"
                >
                  <span className="car-modal__play-icon" aria-hidden>▶</span>
                  <span>Video</span>
                </button>
              )}
            </div>

            {/* Badges */}
            <div className="car-modal__badges">
              <span className={`car-modal__badge${car.condition === "new" ? " car-modal__badge--new" : " car-modal__badge--used"}`}>
                {car.condition === "new" ? "Brand New" : "Used"}
              </span>
              {car.available === false && (
                <span className="car-modal__badge car-modal__badge--sold">Sold / Reserved</span>
              )}
              {car.featured && (
                <span className="car-modal__badge car-modal__badge--featured">Featured</span>
              )}
            </div>
          </div>

          {/* ── RIGHT: Info + Actions ── */}
          <div className="car-modal__info">
            {/* Header */}
            <div className="car-modal__header">
              <h2 className="car-modal__name">{car.name}</h2>
              <p className="car-modal__subtitle">{car.subtitle}</p>
              <div className="car-modal__price">{car.price}</div>
            </div>

            {/* Quick spec pills */}
            <div className="car-modal__spec-pills">
              {car.year && <span>{car.year}</span>}
              {car.color && <span>{car.color}</span>}
              {car.mileage && <span>{car.mileage}</span>}
              {car.specs.map((s) => <span key={s}>{s}</span>)}
            </div>

            {/* Tab bar */}
            <div className="car-modal__tabs" role="tablist">
              {(["overview", "inquire", "testdrive"] as Tab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  className={`car-modal__tab${tab === t ? " active" : ""}`}
                  onClick={() => setTab(t)}
                >
                  {t === "overview" ? "Overview" : t === "inquire" ? "Inquire" : "Test Drive"}
                </button>
              ))}
            </div>

            {/* Tab panels */}
            <div className="car-modal__tab-content">
              {tab === "overview" && (
                <OverviewTab car={car} onInquire={() => setTab("inquire")} onTestDrive={() => setTab("testdrive")} />
              )}
              {tab === "inquire" && (
                <InquireForm car={car} />
              )}
              {tab === "testdrive" && (
                <TestDriveForm car={car} />
              )}
            </div>

            {/* Always-visible WhatsApp shortcut */}
            <a
              href={whatsappMessage(whatsappText)}
              className="car-modal__wa-btn"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span aria-hidden>💬</span>
              WhatsApp about this car
            </a>

            <p className="car-modal__phone-line">
              Or call us: <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Overview tab ── */
function OverviewTab({
  car,
  onInquire,
  onTestDrive,
}: {
  car: CarRecord;
  onInquire: () => void;
  onTestDrive: () => void;
}) {
  return (
    <div className="car-modal__overview">
      {car.description && (
        <p className="car-modal__desc">{car.description}</p>
      )}

      {car.highlights && car.highlights.length > 0 && (
        <div className="car-modal__highlights">
          <h4>Why this car</h4>
          <ul>
            {car.highlights.map((h) => (
              <li key={h}>
                <span className="car-modal__check" aria-hidden>✓</span>
                {h}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="car-modal__cta-row">
        <button type="button" className="btn-primary car-modal__cta-btn" onClick={onInquire}>
          Inquire Now
        </button>
        <button type="button" className="car-modal__cta-btn car-modal__cta-btn--outline" onClick={onTestDrive}>
          Book Test Drive
        </button>
        {car.dailyRate &&
        (car.listingMode === "rent" || car.listingMode === "sale_and_rent") ? (
          <Link
            href={listingHref(car.name, car.id)}
            className="car-modal__cta-btn car-modal__cta-btn--outline"
          >
            Rent {formatRate(car.dailyRate)}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/* ── Shared form fields ── */
function ContactFields() {
  return (
    <>
      <div className="car-modal__form-row">
        <input type="text" name="name" placeholder="Your full name" required />
        <input type="tel" name="phone" placeholder="Phone number" required />
      </div>
      <input type="email" name="email" placeholder="Email (optional)" />
    </>
  );
}

/* ── Inquire form ── */
function InquireForm({ car }: { car: CarRecord }) {
  const { submit, loading, toast, dismissToast } = useSubmitForm();
  const formRef = useRef<HTMLFormElement>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const ok = await submit({
      type: "car_inquiry",
      name: String(data.get("name")),
      phone: String(data.get("phone")),
      email: String(data.get("email") || "") || undefined,
      message: String(data.get("message") || "") || undefined,
      metadata: { vehicle: car.name, price: car.price },
    });
    if (ok) formRef.current?.reset();
  }

  return (
    <form className="car-modal__form" onSubmit={handleSubmit} ref={formRef}>
      <p className="car-modal__form-intro">
        Interested in the <strong>{car.name}</strong>? Leave your details and an agent will call you back within the hour.
      </p>
      {toast && <FormToast type={toast.type} message={toast.message} onDismiss={dismissToast} />}
      <ContactFields />
      <textarea
        name="message"
        placeholder={`I'd like more information about the ${car.name} (${car.price}).`}
        defaultValue={`I'd like more information about the ${car.name} (${car.price}).`}
        rows={3}
      />
      <button type="submit" className="btn-primary" disabled={loading} style={{ width: "100%" }}>
        {loading ? "Sending…" : "Send Inquiry ↗"}
      </button>
    </form>
  );
}

/* ── Test drive form ── */
function TestDriveForm({ car }: { car: CarRecord }) {
  const { submit, loading, toast, dismissToast } = useSubmitForm();
  const formRef = useRef<HTMLFormElement>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const ok = await submit({
      type: "test_drive",
      name: String(data.get("name")),
      phone: String(data.get("phone")),
      email: String(data.get("email") || "") || undefined,
      message: String(data.get("notes") || "") || undefined,
      metadata: {
        vehicle: car.name,
        price: car.price,
        preferredDate: String(data.get("date") || ""),
        preferredTime: String(data.get("time") || ""),
      },
    });
    if (ok) formRef.current?.reset();
  }

  return (
    <form className="car-modal__form" onSubmit={handleSubmit} ref={formRef}>
      <p className="car-modal__form-intro">
        Book a test drive for the <strong>{car.name}</strong>. We&apos;ll confirm your slot within 2 hours.
      </p>
      {toast && <FormToast type={toast.type} message={toast.message} onDismiss={dismissToast} />}
      <ContactFields />
      <div className="car-modal__form-row">
        <input type="date" name="date" min={new Date().toISOString().split("T")[0]} />
        <select name="time">
          <option value="">Preferred time</option>
          <option value="8am-10am">8am – 10am</option>
          <option value="10am-12pm">10am – 12pm</option>
          <option value="12pm-2pm">12pm – 2pm</option>
          <option value="2pm-4pm">2pm – 4pm</option>
          <option value="4pm-6pm">4pm – 6pm</option>
        </select>
      </div>
      <textarea name="notes" placeholder="Any notes — e.g. specific route, accessibility needs (optional)" rows={2} />
      <button type="submit" className="btn-primary" disabled={loading} style={{ width: "100%" }}>
        {loading ? "Booking…" : "Book Test Drive ↗"}
      </button>
    </form>
  );
}
