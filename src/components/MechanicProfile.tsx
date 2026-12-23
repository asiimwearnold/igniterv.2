"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Mechanic, Review } from "@/lib/types";
import { mechanicServiceTypes } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import { SITE, contactWhatsAppHref } from "@/lib/site";
import { initials, isMobileMechanic } from "@/lib/mechanic-display";
import { fetchJsonCachedOptional } from "@/lib/client-cache";
import { useCustomer } from "@/hooks/useCustomer";
import { useIsPhone } from "@/hooks/useIsPhone";
import PageSidebarLayout from "./PageSidebarLayout";
import BookingWizard from "./mechanic/BookingWizard";
import BottomSheet from "./shell/BottomSheet";
import ActionBar from "./shell/ActionBar";
import ReviewForm from "./ReviewForm";
import { setScreenOverride } from "./shell/screen-store";

function lowerFirst(text: string) {
  return text ? text[0].toLowerCase() + text.slice(1) : text;
}

/**
 * Mechanic profile: who they are, what they do, their reviews and a booking
 * form locked to them with the signed-in customer's details prefilled.
 */
export default function MechanicProfile({
  mechanic,
  initialReviews = [],
}: {
  mechanic: Mechanic;
  /** Server-rendered written reviews so the section paints immediately. */
  initialReviews?: Review[];
}) {
  const isPhone = useIsPhone();
  const customer = useCustomer();
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [serviceType, setServiceType] = useState(
    mechanic.services[0] ?? mechanicServiceTypes[0],
  );
  const [bookingOpen, setBookingOpen] = useState(false);
  const [wizardKey, setWizardKey] = useState(0);

  const available = mechanic.available !== false;
  const mobile = isMobileMechanic(mechanic);
  const phoneTel = (mechanic.phone ?? SITE.phoneTel).replace(/\s/g, "");
  const wa = mechanic.phone
    ? contactWhatsAppHref(
        mechanic.phone,
        `Hi ${mechanic.name}, I'd like to ask about servicing my car (via Ignite RV).`,
      )
    : null;

  // Phone AppBar shows the mechanic's name; back goes to the directory.
  useEffect(() => {
    if (!isPhone) return;
    setScreenOverride({ back: true, hideTabBar: false, title: mechanic.name });
    return () => setScreenOverride(null);
  }, [isPhone, mechanic.name]);

  useEffect(() => {
    let active = true;
    fetchJsonCachedOptional<{ reviews: Review[] }>(
      `/api/reviews?targetType=mechanic&targetId=${encodeURIComponent(mechanic.id)}`,
      { reviews: [] },
      30000,
    )
      .then((data) => {
        if (active) setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mechanic.id]);

  const reviewAverage = reviews.length
    ? Math.round(
        (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10,
      ) / 10
    : 0;

  const about =
    mechanic.bio?.trim() ||
    `${mechanic.garage} is based in ${mechanic.location} and specialises in ${lowerFirst(
      mechanic.specialty,
    )}. Services include ${mechanic.services
      .slice(0, 3)
      .join(", ")
      .toLowerCase()}${mechanic.services.length > 3 ? " and more" : ""}.`;

  function loginRedirect() {
    window.location.assign(
      `/login?next=${encodeURIComponent(`${window.location.pathname}#reviews`)}`,
    );
  }

  function scrollToBooking() {
    document
      .getElementById("book")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openBooking(service?: string) {
    if (service) setServiceType(service);
    if (isPhone) {
      setWizardKey((n) => n + 1);
      setBookingOpen(true);
    } else {
      scrollToBooking();
    }
  }

  return (
    <>
      <PageSidebarLayout
        active="mechanics"
      sections={[
        { href: "#profile", label: "Profile" },
        { href: "#book", label: "Book" },
        { href: "#reviews", label: "Reviews" },
      ]}
    >
      {!isPhone && (
        <Link href="/mechanics" className="listing-back">
          ← Back to mechanics
        </Link>
      )}

      <section className="mech-profile" id="profile">
        <div className="mech-profile__head">
          <div className="mech-avatar mech-avatar--lg" aria-hidden>
            {initials(mechanic.name)}
          </div>
          <div className="mech-profile__id">
            <div className="mech-profile__badges">
              {mechanic.featured && (
                <span className="mp-badge mp-badge--sale">Top rated</span>
              )}
              <span className="mp-badge mp-badge--inspected">Verified garage</span>
              {mobile && <span className="mp-badge">Mobile service</span>}
              {available ? (
                <span className="mp-badge mp-badge--rent">Accepting bookings</span>
              ) : (
                <span className="mp-badge">Not accepting bookings</span>
              )}
            </div>
            <h1 className="mech-profile__name">{mechanic.name}</h1>
            <p className="mech-profile__garage">{mechanic.garage}</p>
            <div className="mech-rating">
              <span className="mech-stars" aria-hidden>
                {"★".repeat(Math.max(0, Math.round(mechanic.rating)))}
              </span>
              <strong>{mechanic.rating.toFixed(1)}</strong>
              <span>
                ({mechanic.reviews} reviews) ·{" "}
                {mechanic.jobsDone.toLocaleString("en-US")} jobs
              </span>
            </div>
            <p className="mech-location">Serves {mechanic.location}</p>
          </div>
        </div>

        <div className="mech-profile__price">
          <span className="mech-price-label">From</span>
          <strong className="mech-price">{formatUGX(mechanic.priceFrom)}</strong>
          <span className="mech-price-label">per standard service</span>
        </div>

        <div className="mech-profile__cta">
          <button
            type="button"
            className="btn-primary"
            onClick={() => openBooking()}
            disabled={!available}
          >
            {available ? "Request a booking" : "Not accepting bookings"}
          </button>
          <a href={`tel:${phoneTel}`} className="btn-outline">
            Call {mechanic.phone ?? SITE.phoneDisplay}
          </a>
          {wa && (
            <a
              href={wa}
              className="btn-outline"
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp
            </a>
          )}
        </div>
      </section>

      <section className="mech-profile__about">
        <h2>About {mechanic.garage}</h2>
        <p>{about}</p>
        <div className="mech-services" role="group" aria-label="Services offered">
          {mechanic.services.map((s) => (
            <button
              key={s}
              type="button"
              className={`mech-service${serviceType === s ? " mech-service--on" : ""}`}
              onClick={() => openBooking(s)}
              aria-pressed={serviceType === s}
            >
              {s}
            </button>
          ))}
        </div>
        <p className="sell-note">
          Tap a service to start a request. No payment now — you pay the garage
          after the service. &ldquo;From&rdquo; prices are estimates; the mechanic
          confirms the final quote before starting.
        </p>
      </section>

      {(!isPhone || !available) && (
        <section className="mech-booking" id="book">
          {available ? (
            <>
              <div className="mech-block__head">
                <h2>Request a booking</h2>
                <p>
                  Pick a service, date and slot — {mechanic.name} confirms the
                  price and time before any work starts.
                </p>
              </div>
              <BookingWizard
                mechanics={[mechanic]}
                lockMechanic
                initialMechanicId={mechanic.id}
                initialServiceType={serviceType}
              />
            </>
          ) : (
            <>
              <div className="mech-block__head">
                <h2>Not accepting bookings right now</h2>
                <p>
                  {mechanic.name} at {mechanic.garage} isn&apos;t taking online
                  bookings at the moment — call to check availability or pick
                  another verified mechanic.
                </p>
              </div>
              <div className="mech-profile__cta">
                <a href={`tel:${phoneTel}`} className="btn-outline">
                  Call {mechanic.phone ?? SITE.phoneDisplay}
                </a>
                <Link href="/mechanics" className="btn-outline">
                  Browse other mechanics
                </Link>
              </div>
            </>
          )}
        </section>
      )}

      <section className="mech-profile__about" id="reviews">
        <h2>Reviews{reviews.length ? ` (${reviews.length})` : ""}</h2>
        <div className="reviews-panel">
          <div className="reviews-summary">
            <strong>
              {reviews.length ? reviewAverage.toFixed(1) : mechanic.rating.toFixed(1)}
            </strong>
            <span className="mech-stars" aria-hidden>
              {"★".repeat(
                Math.round(reviews.length ? reviewAverage : mechanic.rating),
              )}
            </span>
            <span>
              {reviews.length
                ? `${reviews.length} written review${reviews.length !== 1 ? "s" : ""}`
                : `${mechanic.reviews} verified review${mechanic.reviews !== 1 ? "s" : ""}`}
            </span>
          </div>

          {reviews.length === 0 ? (
            <p className="reviews-empty">
              No written reviews yet — be the first to share your experience.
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
                  {review.title && (
                    <p className="review-item__title">{review.title}</p>
                  )}
                  <p className="review-item__body">{review.body}</p>
                </li>
              ))}
            </ul>
          )}

          {customer ? (
            <ReviewForm
              targetType="mechanic"
              targetId={mechanic.id}
              targetName={mechanic.garage}
              reviews={reviews}
              meName={customer.name}
              onReviews={setReviews}
              onLogin={loginRedirect}
            />
          ) : (
            <div className="review-signin">
              <p className="car-modal__form-intro">Sign in to write a review.</p>
              <button
                type="button"
                className="btn-outline"
                onClick={loginRedirect}
              >
                Sign in to review
              </button>
            </div>
          )}
        </div>
      </section>
    </PageSidebarLayout>

      {isPhone && available && (
        <>
          <ActionBar label="Booking actions">
            <button
              type="button"
              className="btn-primary action-bar__primary"
              onClick={() => openBooking()}
            >
              Request a booking
            </button>
          </ActionBar>
          <BottomSheet
            open={bookingOpen}
            onClose={() => setBookingOpen(false)}
            title="Request a booking"
          >
            <BookingWizard
              key={wizardKey}
              mechanics={[mechanic]}
              lockMechanic
              initialMechanicId={mechanic.id}
              initialServiceType={serviceType}
              onClose={() => setBookingOpen(false)}
            />
          </BottomSheet>
        </>
      )}
    </>
  );
}
