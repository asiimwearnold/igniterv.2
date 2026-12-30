"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  IconArrowsMaximize,
  IconBrandWhatsapp,
  IconCalendarEvent,
  IconCalendarStats,
  IconCar,
  IconChevronRight,
  IconGauge,
  IconGitCompare,
  IconHeart,
  IconPalette,
  IconPhone,
  IconShieldCheck,
  IconShoppingCart,
  IconSparkles,
  IconStarFilled,
  IconTag,
  IconX,
} from "@tabler/icons-react";
import type { Icon } from "@tabler/icons-react";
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
import ReviewForm from "./ReviewForm";
import { useIsPhone } from "@/hooks/useIsPhone";
import ActionBar from "./shell/ActionBar";
import BottomSheet from "./shell/BottomSheet";
import { setScreenOverride } from "./shell/screen-store";
import { toast } from "./shell/Toast";

type Tab = "overview" | "buy" | "rent" | "reviews";

type KeySpec = { icon: Icon; label: string; value: string };

/** Icon tiles under the price on phones (the full list stays in Specifications). */
function keySpecs(listing: ListingDetailData): KeySpec[] {
  if (listing.kind === "equipment") {
    const specs: KeySpec[] = [];
    const fits = [listing.vehicleMake, listing.vehicleModel].filter(Boolean).join(" ");
    if (fits) specs.push({ icon: IconCar, label: "Fits", value: fits });
    const years = equipmentYearRange(listing);
    if (years) specs.push({ icon: IconCalendarStats, label: "Years", value: years });
    if (listing.brand) specs.push({ icon: IconTag, label: "Brand", value: listing.brand });
    if (listing.condition) {
      specs.push({
        icon: IconSparkles,
        label: "Condition",
        value: listing.condition === "new" ? "Brand new" : "Pre-owned",
      });
    }
    return specs;
  }
  const specs: KeySpec[] = [];
  if (listing.year) specs.push({ icon: IconCalendarEvent, label: "Year", value: String(listing.year) });
  if (listing.mileage) specs.push({ icon: IconGauge, label: "Mileage", value: listing.mileage });
  if (listing.categoryLabel) specs.push({ icon: IconCar, label: "Type", value: listing.categoryLabel });
  if (listing.color) specs.push({ icon: IconPalette, label: "Colour", value: listing.color });
  return specs.slice(0, 4);
}

function inferSpecLabel(spec: string): string {
  const s = spec.trim();
  if (/^\d+(\.\d+)?\s*(L|cc)$/i.test(s)) return "Engine";
  if (/seat/i.test(s)) return "Seats";
  if (/^(AWD|4WD|2WD|FWD|RWD|4x4|4×4)$/i.test(s)) return "Drivetrain";
  if (/^(Auto|Automatic|Manual|CVT|DCT|Tiptronic)$/i.test(s)) return "Transmission";
  if (/^(Petrol|Diesel|Hybrid|Plug-in Hybrid|Electric|EV)$/i.test(s)) return "Fuel";
  if (/^(LHD|RHD|Left[- ]hand|Right[- ]hand)/i.test(s)) return "Steering";
  return "Spec";
}

/** Every specification row: boxed grid on desktop, definition list on phones. */
function specEntries(listing: ListingDetailData): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const add = (label: string, value: string | number | undefined | null) => {
    if (value === undefined || value === null || value === "") return;
    rows.push({ label, value: String(value) });
  };
  if (listing.kind === "equipment") {
    add("Fits", [listing.vehicleMake, listing.vehicleModel].filter(Boolean).join(" "));
    add("Vehicle type", listing.vehicleType);
    add("Model years", equipmentYearRange(listing));
    add("Brand", listing.brand);
    add("Part no.", listing.partNumber);
    add("Imported", listing.importDate ? formatImportDate(listing.importDate) : undefined);
    add("Origin", listing.countryOfOrigin);
    add("Warranty", listing.warranty);
  }
  add("Year", listing.year);
  add("Colour", listing.color);
  add("Mileage", listing.mileage);
  add("Type", listing.categoryLabel);
  if (typeof listing.stock === "number") {
    add("In stock", `${listing.stock} unit${listing.stock !== 1 ? "s" : ""}`);
  }
  for (const spec of listing.specs) rows.push({ label: inferSpecLabel(spec), value: spec });
  return rows;
}

type RateTile = { label: string; value: string };

/** Rental rates for the phone price card: only the rates that exist. */
function rentTiles(listing: ListingDetailData): RateTile[] {
  if (!listing.forRent || !listing.dailyRate) return [];
  const tiles: RateTile[] = [{ label: "Daily rate", value: formatUGX(listing.dailyRate) }];
  if (listing.weeklyRate) tiles.push({ label: "7-day rate", value: formatUGX(listing.weeklyRate) });
  if (listing.rentalDeposit) tiles.push({ label: "Deposit", value: formatUGX(listing.rentalDeposit) });
  return tiles;
}

export default function ListingDetail({ listing }: { listing: ListingDetailData }) {
  const isPhone = useIsPhone();
  const [activeImg, setActiveImg] = useState(0);
  const [tab, setTab] = useState<Tab>("overview");
  const [saved, setSaved] = useState(false);
  const [cartMsg, setCartMsg] = useState("");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [meName, setMeName] = useState<string | null>(null);
  /** Phone: buy inquiry, booking and review forms open in bottom sheets. */
  const [sheet, setSheet] = useState<"buy" | "rent" | "review" | null>(null);
  /** Phone: full-screen photo viewer, opened at this image index. */
  const [lightbox, setLightbox] = useState<number | null>(null);
  const pagerRef = useRef<HTMLDivElement>(null);
  const pagerRaf = useRef(0);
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
  const facts = keySpecs(listing);
  const specRows = specEntries(listing);
  const rateTiles = rentTiles(listing);
  const inspectionEval = listing.inspection
    ? evaluateInspection(listing.inspection)
    : null;

  // Phone: the pushed AppBar shows the listing name instead of "Listing".
  useEffect(() => {
    if (!isPhone) return;
    setScreenOverride({ back: true, hideTabBar: false, title: listing.name });
    return () => setScreenOverride(null);
  }, [isPhone, listing.name]);

  useEffect(() => () => {
    if (pagerRaf.current) cancelAnimationFrame(pagerRaf.current);
  }, []);

  function onPagerScroll() {
    if (pagerRaf.current) return;
    pagerRaf.current = requestAnimationFrame(() => {
      pagerRaf.current = 0;
      const el = pagerRef.current;
      if (!el || el.clientWidth <= 0) return;
      const next = Math.round(el.scrollLeft / el.clientWidth);
      setActiveImg(Math.max(0, Math.min(images.length - 1, next)));
    });
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchJsonCachedOptional<{ reviews: Review[] }>(
        `/api/reviews?targetType=listing&targetId=${encodeURIComponent(listing.id)}`,
        { reviews: [] },
        30000,
      ),
      fetchJsonCachedOptional<{ customer: { name: string } | null }>(
        "/api/auth/customer/me",
        { customer: null },
        3000,
      ).then(async (meData) => {
        const savedData = meData.customer
          ? await fetchJsonCachedOptional<{ listingId: string }[]>(
              "/api/account/saved-listings",
              [],
              30000,
            )
          : [];
        return { meData, savedData };
      }),
    ])
      .then(([reviewData, { meData, savedData }]) => {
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

  /** Phone: the rating line under the title jumps to the Reviews section. */
  function scrollToReviews() {
    document
      .getElementById("listing-reviews")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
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
    if (isPhone) toast("Added to cart", "success");
    else setCartMsg("Added to cart.");
  }

  const whatsappText = `Hi Ignite RV, I'm interested in the ${listing.name} on your marketplace.`;

  const backHref =
    listing.kind === "equipment"
      ? "/equipment"
      : listing.forRent && !listing.forSale
        ? "/marketplace?mode=rent"
        : "/marketplace";

  return (
    <div className={`listing-page${isPhone ? " listing-page--app" : ""}`}>
      <PageSidebarLayout
        active={listing.kind === "equipment" ? "equipment" : "marketplace"}
      >
      {!isPhone && (
        <Link href={backHref} className="listing-back">
          {listing.kind === "equipment"
            ? "← Back to parts store"
            : "← Back to marketplace"}
        </Link>
      )}

      <div className="listing-grid">
        {/* ── Gallery: swipeable pager on phones, main image + thumbs on desktop ── */}
        {isPhone ? (
          <div className="listing-pager">
            <div
              className="listing-pager__track"
              ref={pagerRef}
              onScroll={onPagerScroll}
              role="group"
              aria-label={`${listing.name} photos`}
            >
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  className="listing-pager__slide"
                  onClick={() => setLightbox(i)}
                  aria-label={`Open photo ${i + 1} of ${images.length}`}
                >
                  <Image
                    src={src}
                    alt={`${listing.name}: photo ${i + 1}`}
                    fill
                    sizes="100vw"
                    priority={i === 0}
                  />
                </button>
              ))}
            </div>
            <div className="listing-pager__tags">
              {listing.featured && <span className="ld-tag ld-tag--fire">Featured</span>}
              <span className="ld-tag">
                {listing.condition === "new" ? "Brand new" : "Pre-owned"}
              </span>
              {!listing.available && <span className="ld-tag ld-tag--sold">Sold</span>}
            </div>
            <span className="listing-pager__expand" aria-hidden>
              <IconArrowsMaximize size={15} stroke={1.9} />
            </span>
            <div className="listing-pager__bar">
              {inspectionEval && (
                <span className="listing-pager__inspect">
                  <IconShieldCheck size={14} stroke={1.9} aria-hidden />
                  {inspectionEval.score}/100
                </span>
              )}
              {images.length > 1 && images.length <= 8 && (
                <span className="listing-pager__dots" aria-hidden>
                  {images.map((src, i) => (
                    <i key={src} className={i === activeImg ? "is-active" : undefined} />
                  ))}
                </span>
              )}
              {images.length > 1 && (
                <span className="listing-pager__count">
                  {activeImg + 1} / {images.length}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="listing-gallery">
            <div className="listing-main-img">
              <Image
                src={images[activeImg]}
                alt={`${listing.name}: photo ${activeImg + 1}`}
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
        )}

        {/* ── Info ── */}
        <div className="listing-info">
          {isPhone ? (
            <>
              <div className="ld-head">
                <span className="ld-eyebrow">
                  {listing.kind === "car" ? "Car" : "Parts"} · {listing.categoryLabel}
                </span>
                <h1 className="listing-title">{listing.name}</h1>
                <p className="listing-sub">{listing.subtitle}</p>
                {reviews.length > 0 && (
                  <button type="button" className="ld-rating" onClick={scrollToReviews}>
                    <IconStarFilled size={14} aria-hidden />
                    <strong>{reviewAverage.toFixed(1)}</strong>
                    <span>
                      · {reviews.length} review{reviews.length !== 1 ? "s" : ""}
                    </span>
                    <IconChevronRight size={15} aria-hidden />
                  </button>
                )}
              </div>

              <PhonePriceCard listing={listing} rates={rateTiles} />

              {facts.length > 0 && (
                <ul className="listing-facts" aria-label="Key specs">
                  {facts.map((fact) => (
                    <li key={fact.label} className="listing-fact">
                      <fact.icon size={16} stroke={1.8} aria-hidden />
                      <span>{fact.label}</span>
                      <strong>{fact.value}</strong>
                    </li>
                  ))}
                </ul>
              )}

              <div className="listing-contact">
                <a
                  href={whatsappMessage(whatsappText)}
                  className="listing-contact__wa"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <IconBrandWhatsapp size={18} stroke={1.9} aria-hidden />
                  WhatsApp us
                </a>
                <a href={`tel:${SITE.phoneTel}`} className="listing-contact__call">
                  <IconPhone size={17} stroke={1.9} aria-hidden />
                  {SITE.phoneDisplay}
                </a>
              </div>
            </>
          ) : (
            <>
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
            </>
          )}

          {/* Quick actions (desktop; phones get the fixed ActionBar) */}
          {!isPhone && (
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
          )}
          {!isPhone && cartMsg && (
            <p className="listing-cart-msg" role="status">
              {cartMsg}{" "}
              <Link href="/cart" className="service-link" style={{ marginTop: 0 }}>
                View cart →
              </Link>
            </p>
          )}

          {isPhone ? (
            <>
              {/* Stacked sections replace the desktop tabs; the buy inquiry,
                  booking and review forms open in bottom sheets. */}
              <section className="listing-section">
                <h2 className="listing-section__title">Overview</h2>
                <OverviewText listing={listing} />
              </section>

              {listing.inspection && inspectionEval && (
                <section className="listing-section">
                  <h2 className="listing-section__title">Inspection report</h2>
                  <InspectionCard listing={listing} />
                </section>
              )}

              {specRows.length > 0 && (
                <section className="listing-section">
                  <h2 className="listing-section__title">Specifications</h2>
                  <dl className="ld-rows">
                    {specRows.map((row, i) => (
                      <div key={`${row.label}-${i}`} className="ld-rows__row">
                        <dt>{row.label}</dt>
                        <dd>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              <section className="listing-section" id="listing-reviews">
                <h2 className="listing-section__title">
                  Reviews{reviews.length ? ` (${reviews.length})` : ""}
                </h2>
                <ReviewsSection
                  listing={listing}
                  reviews={reviews}
                  average={reviewAverage}
                  meName={meName}
                  onReviews={setReviews}
                  onLogin={loginRedirect}
                  onWrite={meName ? () => setSheet("review") : loginRedirect}
                />
              </section>
            </>
          ) : (
            <>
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
            </>
          )}
        </div>
      </div>
      </PageSidebarLayout>

      {/* Phones: fixed CTA bar + the buy / book sheets + full-screen photos */}
      {isPhone && (
        <>
          <ActionBar label="Listing actions">
            <button
              type="button"
              className={`listing-toggle listing-toggle--icon${saved ? " active" : ""}`}
              aria-label={saved ? "Remove from saved" : "Save listing"}
              aria-pressed={saved}
              onClick={toggleSaved}
            >
              <IconHeart size={19} stroke={2} aria-hidden />
            </button>
            <button
              type="button"
              className={`listing-toggle listing-toggle--icon${inCompare ? " active" : ""}`}
              aria-label={inCompare ? "Remove from compare" : "Add to compare"}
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
              <IconGitCompare size={19} stroke={2} aria-hidden />
            </button>

            {listing.kind === "equipment" ? (
              listing.forSale ? (
                <button
                  type="button"
                  className="btn-primary action-bar__primary"
                  onClick={addToCart}
                  disabled={!listing.available}
                >
                  <IconShoppingCart size={17} stroke={2} aria-hidden />
                  {listing.available ? "Add to cart" : "Out of stock"}
                </button>
              ) : null
            ) : listing.forSale && listing.forRent ? (
              <>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setSheet("buy")}
                >
                  Buy
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setSheet("rent")}
                >
                  Book
                </button>
              </>
            ) : listing.forRent ? (
              <button
                type="button"
                className="btn-primary"
                onClick={() => setSheet("rent")}
              >
                Book rental
              </button>
            ) : listing.forSale ? (
              <button
                type="button"
                className="btn-primary"
                onClick={() => setSheet("buy")}
              >
                Inquire to buy
              </button>
            ) : null}
          </ActionBar>

          <BottomSheet
            open={sheet === "buy"}
            onClose={() => setSheet(null)}
            title={
              listing.kind === "equipment" ? "Ask about this part" : "Buy inquiry"
            }
          >
            <BuyTab listing={listing} />
          </BottomSheet>

          <BottomSheet
            open={sheet === "rent" && listing.forRent}
            onClose={() => setSheet(null)}
            title="Book rental"
          >
            {listing.forRent && <BookingForm listing={listing} />}
          </BottomSheet>

          <BottomSheet
            open={sheet === "review"}
            onClose={() => setSheet(null)}
            title="Write a review"
          >
            {meName && (
              <ReviewForm
                targetType="listing"
                targetId={listing.id}
                targetName={listing.name}
                reviews={reviews}
                meName={meName}
                onReviews={setReviews}
                onLogin={loginRedirect}
                onSuccess={() => {
                  setSheet(null);
                  toast("Review published", "success");
                }}
              />
            )}
          </BottomSheet>

          {lightbox !== null && (
            <BottomSheet
              open
              onClose={() => setLightbox(null)}
              bare
              size="full"
              label={`${listing.name} photos`}
            >
              <PhotoLightbox
                images={images}
                startIndex={lightbox}
                name={listing.name}
                onClose={() => setLightbox(null)}
              />
            </BottomSheet>
          )}
        </>
      )}
    </div>
  );
}

/** Full-screen photo viewer: swipe between photos, ✕ or Back closes it. */
function PhotoLightbox({
  images,
  startIndex,
  name,
  onClose,
}: {
  images: string[];
  startIndex: number;
  name: string;
  onClose: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const [index, setIndex] = useState(startIndex);

  // Open on the photo that was tapped (DOM scroll, no state cascade).
  useEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollLeft = startIndex * el.clientWidth;
  }, [startIndex]);

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, []);

  function onScroll() {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const el = trackRef.current;
      if (!el || el.clientWidth <= 0) return;
      const next = Math.round(el.scrollLeft / el.clientWidth);
      setIndex(Math.max(0, Math.min(images.length - 1, next)));
    });
  }

  return (
    <div className="lightbox">
      <div className="lightbox__bar">
        <span className="lightbox__count">
          {index + 1} / {images.length}
        </span>
        <button
          type="button"
          className="lightbox__close"
          onClick={onClose}
          aria-label="Close photos"
        >
          <IconX size={22} stroke={2} aria-hidden />
        </button>
      </div>
      <div className="lightbox__track" ref={trackRef} onScroll={onScroll}>
        {images.map((src, i) => (
          <div key={src} className="lightbox__slide">
            <Image src={src} alt={`${name}: photo ${i + 1}`} fill sizes="100vw" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Phone price card: hero price + status chips + adaptive rental-rate tiles. */
function PhonePriceCard({
  listing,
  rates,
}: {
  listing: ListingDetailData;
  rates: RateTile[];
}) {
  const isPart = listing.kind === "equipment";
  const chips: { label: string; tone: "sale" | "rent" }[] = [];
  if (isPart) {
    chips.push({
      label: listing.available ? "In stock" : "Out of stock",
      tone: listing.available ? "rent" : "sale",
    });
  } else {
    if (listing.forSale) chips.push({ label: "For sale", tone: "sale" });
    if (listing.forRent) chips.push({ label: "For rent", tone: "rent" });
    if (!listing.available) chips.push({ label: "Sold", tone: "sale" });
  }
  const label = listing.forSale ? (isPart ? "Price" : "Sale price") : "Rental";
  const amount =
    !listing.forSale && listing.forRent && listing.dailyRate
      ? `From ${formatRate(listing.dailyRate)}`
      : listing.forSale
        ? listing.price
        : "Available to rent";

  return (
    <div className="ld-price">
      <div className="ld-price__hero">
        <div className="ld-price__fig">
          <span className="ld-price__label">{label}</span>
          <strong className="ld-price__amount">{amount}</strong>
        </div>
        <div className="ld-price__chips">
          {chips.map((chip) => (
            <span key={chip.label} className={`ld-chip ld-chip--${chip.tone}`}>
              {chip.label}
            </span>
          ))}
        </div>
      </div>

      {rates.length > 0 && (
        <>
          {listing.forSale && <span className="ld-price__caption">Rental rates</span>}
          <div className="ld-rates">
            {rates.map((rate) => (
              <div key={rate.label} className="ld-rate">
                <span>{rate.label}</span>
                <strong>{rate.value}</strong>
              </div>
            ))}
          </div>
          {listing.rentalDeposit ? (
            <p className="ld-price__foot">
              Deposit is refunded when the {isPart ? "item" : "car"} is returned in
              good condition.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

/** Description, highlight list and (parts) fitment note. */
function OverviewText({ listing }: { listing: ListingDetailData }) {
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
    </>
  );
}

/** Ignite RV inspection report: score, grade pill, per-item pass/fail list. */
function InspectionCard({ listing }: { listing: ListingDetailData }) {
  const inspection = listing.inspection;
  if (!inspection) return null;
  const evaluation = evaluateInspection(inspection);
  return (
    <div className="inspection-card">
      <div className="inspection-card__head">
        <div>
          <span className="inspection-card__label">Ignite RV inspection</span>
          <strong className="inspection-card__score">
            {evaluation.score}/100
          </strong>{" "}
          <span
            className={`inspection-grade inspection-grade--${evaluation.grade}`}
          >
            {inspectionGradeLabels[evaluation.grade]}
          </span>
        </div>
        <span className="inspection-card__meta">
          {inspection.inspectedBy} · {inspection.inspectedAt}
        </span>
      </div>
      <ul className="inspection-list">
        {inspection.items.map((item) => (
          <li key={item.label} className={item.passed ? "passed" : "failed"}>
            <span aria-hidden>{item.passed ? "✓" : "✕"}</span>
            {item.label}
          </li>
        ))}
      </ul>
      {inspection.notes && <p className="inspection-note">{inspection.notes}</p>}
    </div>
  );
}

/** Desktop Overview tab: text + inspection + boxed spec grid + CTA row. */
function OverviewPanel({
  listing,
  onBuy,
  onRent,
}: {
  listing: ListingDetailData;
  onBuy: () => void;
  onRent: () => void;
}) {
  const specRows = specEntries(listing);
  return (
    <>
      <OverviewText listing={listing} />

      {listing.inspection && <InspectionCard listing={listing} />}

      <div className="listing-spec-grid">
        {specRows.map((row, i) => (
          <div className="listing-spec" key={`${row.label}-${i}`}>
            <span>{row.label}</span>
            {row.value}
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
            <strong>Add to cart</strong> and check out: your order is tracked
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
  const [payment, setPayment] = useState<{
    ref: string;
    amount: number;
    instructions?: string;
    redirectUrl?: string;
  } | null>(null);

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
          kind: listing.category === "bike" ? "bike_rental" : "car_rental",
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
      setPayment(
        (json.payment as {
          ref: string;
          amount: number;
          instructions?: string;
          redirectUrl?: string;
        } | null) ?? null,
      );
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
        {payment && (
          <p>
            Payment reference <strong>{payment.ref}</strong> ·{" "}
            <strong>{formatUGX(payment.amount)}</strong>
          </p>
        )}
        {payment?.redirectUrl ? (
          <div className="car-modal__cta-row">
            <a href={payment.redirectUrl} className="btn-primary car-modal__cta-btn">
              Pay now · {formatUGX(payment.amount)}
            </a>
          </div>
        ) : payment?.instructions ? (
          <p className="sell-note">{payment.instructions}</p>
        ) : null}
        <div className="car-modal__cta-row">
          <button
            type="button"
            className="btn-primary car-modal__cta-btn"
            onClick={() => {
              setConfirmed(null);
              setPayment(null);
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
  onWrite,
}: {
  listing: ListingDetailData;
  reviews: Review[];
  average: number;
  meName: string | null;
  onReviews: (reviews: Review[]) => void;
  onLogin: () => void;
  /** Phone: the form lives in a bottom sheet, so the section shows a button. */
  onWrite?: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? reviews : reviews.slice(0, onWrite ? 3 : reviews.length);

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
          No reviews yet: be the first to share your experience.
        </p>
      ) : (
        <>
          <ul className="reviews-list">
            {visible.map((review) => (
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
          {onWrite && reviews.length > 3 && (
            <button
              type="button"
              className="ld-more"
              aria-expanded={showAll}
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll ? "Show fewer reviews" : `Show all ${reviews.length} reviews`}
            </button>
          )}
        </>
      )}

      {onWrite ? (
        <button type="button" className="btn-outline ld-write" onClick={onWrite}>
          {meName ? "Write a review" : "Sign in to review"}
        </button>
      ) : meName ? (
        <ReviewForm
          targetType="listing"
          targetId={listing.id}
          targetName={listing.name}
          reviews={reviews}
          meName={meName}
          onReviews={onReviews}
          onLogin={onLogin}
        />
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



