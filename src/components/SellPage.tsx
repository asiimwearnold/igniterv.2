"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { equipmentCategoryLabels, type EquipmentCategory } from "@/lib/types";
import { SITE, whatsappMessage } from "@/lib/site";
import PageSidebarLayout from "./PageSidebarLayout";
import SellFlowMobile from "./SellFlowMobile";
import { useCustomer } from "@/hooks/useCustomer";
import { useIsPhone } from "@/hooks/useIsPhone";

type Kind = "car" | "equipment" | "swap";

const CAR_CATEGORIES = [
  { value: "suv", label: "SUV" },
  { value: "sedan", label: "Sedan" },
  { value: "truck", label: "Truck / Pickup" },
  { value: "bike", label: "Bike / Motorcycle" },
];

const PAYMENT_OPTIONS = [
  { value: "cash", label: "Cash" },
  { value: "hire_purchase", label: "Hire purchase" },
  { value: "card", label: "Card (payment gateway)" },
] as const;

type SuccessState = { reference: string; name: string; kind: Kind };

export default function SellPage({ cardEnabled = false }: { cardEnabled?: boolean }) {
  const customer = useCustomer();
  // Phones get the step-by-step app flow; desktop keeps this page as-is.
  const isPhone = useIsPhone();
  const [kind, setKind] = useState<Kind>("car");
  const [carCategory, setCarCategory] = useState("suv");
  const [equipCategory, setEquipCategory] =
    useState<EquipmentCategory>("exterior");
  const [openToRent, setOpenToRent] = useState(false);
  const [paymentOptions, setPaymentOptions] = useState<string[]>(["cash"]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<SuccessState | null>(null);
  const [formKey, setFormKey] = useState(0);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const priceValue = Number(data.get("priceValue"));
    const dailyRateRaw = String(data.get("dailyRate") || "").trim();
    const yearRaw = String(data.get("year") || "").trim();
    const yearFromRaw = String(data.get("yearFrom") || "").trim();
    const yearToRaw = String(data.get("yearTo") || "").trim();
    const rentable = kind === "car" && openToRent;
    const swapFor = String(data.get("swapFor") || "").trim();
    const swapBudgetRaw = String(data.get("swapBudget") || "").trim();

    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      setError("Enter a valid asking price in UGX.");
      return;
    }
    if (kind === "swap" && swapFor.length < 3) {
      setError("Tell us what you want to swap for.");
      return;
    }
    if (rentable && (!dailyRateRaw || Number(dailyRateRaw) <= 0)) {
      setError("Enter a daily rental rate, or untick 'Also open to rent'.");
      return;
    }
    if (kind === "equipment" && yearFromRaw && yearToRaw && Number(yearToRaw) < Number(yearFromRaw)) {
      setError("Year to must be on or after Year from.");
      return;
    }

    const optionalText = (key: string) =>
      String(data.get(key) || "").trim() || undefined;

    const payload = {
      kind,
      name: String(data.get("name") || "").trim(),
      category: kind === "equipment" ? equipCategory : carCategory,
      condition: String(data.get("condition") || "used"),
      year: (kind === "car" || kind === "swap") && yearRaw ? Number(yearRaw) : undefined,
      // Parts are sold, never rented; fitment + import details apply to equipment.
      brand: kind === "equipment" ? optionalText("brand") : undefined,
      partNumber: kind === "equipment" ? optionalText("partNumber") : undefined,
      vehicleType: kind === "equipment" ? optionalText("vehicleType") : undefined,
      vehicleMake: kind === "equipment" ? optionalText("vehicleMake") : undefined,
      vehicleModel: kind === "equipment" ? optionalText("vehicleModel") : undefined,
      yearFrom:
        kind === "equipment" && yearFromRaw ? Number(yearFromRaw) : undefined,
      yearTo: kind === "equipment" && yearToRaw ? Number(yearToRaw) : undefined,
      importDate: kind === "equipment" ? optionalText("importDate") : undefined,
      countryOfOrigin:
        kind === "equipment" ? optionalText("countryOfOrigin") : undefined,
      warranty: kind === "equipment" ? optionalText("warranty") : undefined,
      priceValue,
      openToRent: rentable,
      dailyRate: rentable && dailyRateRaw ? Number(dailyRateRaw) : undefined,
      swapFor: kind === "swap" ? swapFor : undefined,
      swapBudget: kind === "swap" && swapBudgetRaw ? Number(swapBudgetRaw) : undefined,
      paymentOptions: kind === "equipment" ? undefined : paymentOptions,
      description: String(data.get("description") || "").trim() || undefined,
      imageUrl: String(data.get("imageUrl") || "").trim() || undefined,
      sellerName: String(data.get("sellerName") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      email: String(data.get("email") || "").trim() || undefined,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/sell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof json.error === "string"
            ? json.error
            : "Could not submit your listing. Please try again.",
        );
        return;
      }
      setSuccess({
        reference: String(json.reference ?? ""),
        name: payload.name,
        kind,
      });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function togglePaymentOption(value: string) {
    setPaymentOptions((prev) => {
      if (prev.includes(value)) {
        const next = prev.filter((p) => p !== value);
        return next.length ? next : prev;
      }
      return [...prev, value];
    });
  }

  function reset() {
    setSuccess(null);
    setOpenToRent(false);
    setPaymentOptions(["cash"]);
    setFormKey((k) => k + 1);
  }

  if (isPhone) {
    return (
      <SellFlowMobile
        cardEnabled={cardEnabled}
        customer={
          customer
            ? { name: customer.name, phone: customer.phone, email: customer.email }
            : null
        }
      />
    );
  }

  return (
    <div className="inner-page sell-page-desktop">
      <div className="inner-page__hero">
        <div className="inner-page__hero-inner">
          <div className="section-label">Sell on Ignite RV</div>
          <h1 className="inner-page__title">
            Sell Your <em>Car</em> or Equipment
          </h1>
          <p className="inner-page__sub">
            List your vehicle or car equipment for free. We review every
            submission, verify the details, and publish it to buyers and renters
            across Kampala.
          </p>
        </div>
      </div>

      <div className="inner-page__body">
        <PageSidebarLayout
          active="sell"
          sections={[
            { href: "#sell-form", label: "Listing form" },
            { href: "#sell-steps", label: "How it works" },
          ]}
        >
        {success ? (
          <div className="sell-success">
            <h3>Listing submitted ✓</h3>
            <p>
              Thanks! We&apos;ve received your listing for{" "}
              <strong>{success.name}</strong>. Our team will review it and call
              you within 24 hours to confirm details before it goes live on the
              marketplace.
            </p>
            <div className="booking-success__ref">
              Reference: {success.reference}
            </div>
            <div className="car-modal__cta-row" style={{ marginTop: "1rem" }}>
              <button
                type="button"
                className="btn-primary car-modal__cta-btn"
                onClick={reset}
              >
                List another item
              </button>
              <Link
                href="/marketplace"
                className="car-modal__cta-btn car-modal__cta-btn--outline"
              >
                Browse marketplace
              </Link>
              <a
                href={whatsappMessage(
                  `Hi Ignite RV, I submitted a listing (${success.reference}) for ${success.name}.`,
                )}
                className="car-modal__cta-btn car-modal__cta-btn--outline"
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp us
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="sell-steps" id="sell-steps">
              <div className="sell-step">
                <span className="sell-step__num">01</span>
                <h3>Tell us about it</h3>
                <p>
                  Share the make, condition, asking price and a few photos. Takes
                  under two minutes.
                </p>
              </div>
              <div className="sell-step">
                <span className="sell-step__num">02</span>
                <h3>We review &amp; verify</h3>
                <p>
                  An agent confirms ownership, condition and pricing, then
                  publishes your listing to the marketplace.
                </p>
              </div>
              <div className="sell-step">
                <span className="sell-step__num">03</span>
                <h3>Sell or rent out</h3>
                <p>
                  Buyers and renters contact us, we handle viewings and paperwork,
                  and you get paid.
                </p>
              </div>
            </div>

            <form
              className="sell-form-card"
              id="sell-form"
              onSubmit={handleSubmit}
              key={`${formKey}-${customer?.id ?? "guest"}`}
            >
              <div
                className="sell-kind-toggle"
                role="group"
                aria-label="What are you selling?"
              >
                <button
                  type="button"
                  className={`sell-kind-btn${kind === "car" ? " active" : ""}`}
                  onClick={() => setKind("car")}
                >
                  🚗 I&apos;m selling a car
                </button>
                <button
                  type="button"
                  className={`sell-kind-btn${kind === "equipment" ? " active" : ""}`}
                  onClick={() => setKind("equipment")}
                >
                  🧰 I&apos;m selling parts or accessories
                </button>
                <button
                  type="button"
                  className={`sell-kind-btn${kind === "swap" ? " active" : ""}`}
                  onClick={() => setKind("swap")}
                >
                  🔁 I want to swap my car
                </button>
              </div>

              <div className="sell-form-grid">
                <label className="sell-field sell-field--full">
                  <span>Item name</span>
                  <input
                    name="name"
                    placeholder={
                      kind === "car"
                        ? "e.g. Toyota Land Cruiser Prado TX"
                        : "e.g. LED Headlight Assembly — Toyota RAV4"
                    }
                    required
                    minLength={2}
                  />
                </label>

                <label className="sell-field">
                  <span>Category</span>
                  {kind === "car" ? (
                    <select
                      value={carCategory}
                      onChange={(e) => setCarCategory(e.target.value)}
                    >
                      {CAR_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={equipCategory}
                      onChange={(e) =>
                        setEquipCategory(e.target.value as EquipmentCategory)
                      }
                    >
                      {Object.entries(equipmentCategoryLabels).map(
                        ([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ),
                      )}
                    </select>
                  )}
                </label>

                <label className="sell-field">
                  <span>Condition</span>
                  <select name="condition" defaultValue="used">
                    <option value="used">Used</option>
                    <option value="new">New</option>
                  </select>
                </label>

                {(kind === "car" || kind === "swap") && (
                  <label className="sell-field">
                    <span>Year</span>
                    <input
                      type="number"
                      name="year"
                      min={1980}
                      max={2030}
                      placeholder="e.g. 2018"
                    />
                  </label>
                )}

                {kind === "swap" && (
                  <>
                    <label className="sell-field sell-field--full">
                      <span>What do you want to swap for?</span>
                      <textarea
                        name="swapFor"
                        rows={2}
                        required
                        placeholder="e.g. Toyota Premio 2016 or newer, automatic, or a similar SUV"
                      />
                    </label>
                    <label className="sell-field">
                      <span>Cash you can add on top (UGX, optional)</span>
                      <input
                        type="number"
                        name="swapBudget"
                        min={0}
                        placeholder="e.g. 8000000"
                      />
                    </label>
                  </>
                )}

                {kind === "equipment" && (
                  <>
                    <label className="sell-field">
                      <span>Vehicle type</span>
                      <select name="vehicleType" defaultValue="SUV">
                        <option value="SUV">SUV</option>
                        <option value="Sedan">Sedan</option>
                        <option value="Pickup">Pickup</option>
                        <option value="Universal">Universal fit</option>
                      </select>
                    </label>

                    <label className="sell-field">
                      <span>Car make</span>
                      <input name="vehicleMake" placeholder="e.g. Toyota" required />
                    </label>

                    <label className="sell-field">
                      <span>Car model</span>
                      <input name="vehicleModel" placeholder="e.g. RAV4" required />
                    </label>

                    <label className="sell-field">
                      <span>Year from</span>
                      <input
                        type="number"
                        name="yearFrom"
                        min={1980}
                        max={2030}
                        placeholder="e.g. 2016"
                        required
                      />
                    </label>

                    <label className="sell-field">
                      <span>Year to</span>
                      <input
                        type="number"
                        name="yearTo"
                        min={1980}
                        max={2030}
                        placeholder="e.g. 2021"
                      />
                    </label>

                    <label className="sell-field">
                      <span>Import date</span>
                      <input type="date" name="importDate" required />
                    </label>

                    <label className="sell-field">
                      <span>Brand</span>
                      <input name="brand" placeholder="e.g. Denso" />
                    </label>

                    <label className="sell-field">
                      <span>Part number</span>
                      <input name="partNumber" placeholder="e.g. TOY-81150-02A70" />
                    </label>

                    <label className="sell-field">
                      <span>Country of origin</span>
                      <input name="countryOfOrigin" placeholder="e.g. Japan" />
                    </label>

                    <label className="sell-field">
                      <span>Warranty</span>
                      <input name="warranty" placeholder="e.g. 6 months" />
                    </label>
                  </>
                )}

                <label className="sell-field">
                  <span>{kind === "swap" ? "Your car's value (UGX)" : "Asking price (UGX)"}</span>
                  <input
                    type="number"
                    name="priceValue"
                    min={1}
                    placeholder={kind === "equipment" ? "e.g. 480000" : "e.g. 35000000"}
                    required
                  />
                </label>

                {kind === "car" && (
                  <>
                    <label className="sell-check-row">
                      <input
                        type="checkbox"
                        checked={openToRent}
                        onChange={(e) => setOpenToRent(e.target.checked)}
                      />
                      Also open to renting it out
                    </label>

                    {openToRent && (
                      <label className="sell-field">
                        <span>Daily rental rate (UGX)</span>
                        <input
                          type="number"
                          name="dailyRate"
                          min={1}
                          placeholder="e.g. 150000"
                          required
                        />
                      </label>
                    )}
                  </>
                )}

                {kind !== "equipment" && (
                  <div className="sell-field sell-field--full">
                    <span>Payment options</span>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
                      {PAYMENT_OPTIONS.map((opt) => {
                        const checked = paymentOptions.includes(opt.value);
                        const disabled = opt.value === "card" && !cardEnabled;
                        return (
                          <label
                            key={opt.value}
                            className="sell-check-row"
                            style={disabled ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={disabled}
                              onChange={() => togglePaymentOption(opt.value)}
                            />
                            {opt.label}
                            {disabled && <small> (coming soon)</small>}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <label className="sell-field sell-field--full">
                  <span>Photo URL (optional)</span>
                  <input
                    type="text"
                    name="imageUrl"
                    placeholder="https://… — or our team can add photos at inspection"
                  />
                </label>

                <label className="sell-field sell-field--full">
                  <span>Description</span>
                  <textarea
                    name="description"
                    rows={3}
                    placeholder={
                      kind === "car"
                        ? "Condition, mileage, extras, service history…"
                        : "Condition, what it fits, what's in the box…"
                    }
                  />
                </label>

                <label className="sell-field">
                  <span>Your name</span>
                  <input name="sellerName" placeholder="Full name" defaultValue={customer?.name ?? ""} required />
                </label>

                <label className="sell-field">
                  <span>Phone number</span>
                  <input
                    type="tel"
                    name="phone"
                    placeholder="+256 7XX XXX XXX"
                    defaultValue={customer?.phone ?? ""}
                    required
                    minLength={9}
                  />
                </label>

                <label className="sell-field">
                  <span>Email (optional)</span>
                  <input type="email" name="email" placeholder="you@example.com" defaultValue={customer?.email ?? ""} />
                </label>
              </div>

              {error && (
                <p className="sell-form-error" role="alert">
                  {error}
                </p>
              )}

              <div className="sell-form-actions">
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? "Submitting…" : "Submit listing ↗"}
                </button>
              </div>
              <p className="sell-note">
                Listing is free. Every car is inspected by our team against the
                Ignite RV 8-point standard before it can be published — cars that
                don&apos;t meet the standard (75+ score and all critical checks)
                are not listed until issues are fixed. A listing fee or commission
                (agreed upfront) may apply only when your item sells. Questions? Call{" "}
                <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a> or{" "}
                <a
                  href={whatsappMessage("Hi Ignite RV, I want to sell my car/equipment.")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp us
                </a>
                .
              </p>
            </form>
          </>
        )}
        </PageSidebarLayout>
      </div>
    </div>
  );

}
