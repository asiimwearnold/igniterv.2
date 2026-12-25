"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  IconArrowRight,
  IconArrowsExchange,
  IconBrandWhatsapp,
  IconCamera,
  IconCar,
  IconCircleCheck,
  IconTool,
  IconX,
} from "@tabler/icons-react";
import {
  equipmentCategoryLabels,
  sellPaymentOptionLabels,
  type EquipmentCategory,
  type SellPaymentOption,
} from "@/lib/types";
import { SITE, whatsappMessage } from "@/lib/site";
import { resizeImageFile, uploadSellPhoto } from "@/lib/image-resize";
import { setScreenOverride } from "@/components/shell/screen-store";
import { toast } from "@/components/shell/Toast";
import FormField from "@/components/shell/FormField";

type Kind = "car" | "equipment" | "swap";
type CustomerInfo = {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
} | null;

const CAR_CATEGORIES = [
  { value: "suv", label: "SUV" },
  { value: "sedan", label: "Sedan" },
  { value: "truck", label: "Truck / Pickup" },
  { value: "bike", label: "Bike / Motorcycle" },
];

const PAYMENT_OPTIONS = Object.entries(sellPaymentOptionLabels) as [
  SellPaymentOption,
  string,
][];

const STEPS = ["What", "Details", "Price", "Photos", "About", "Contact", "Review"] as const;
const DRAFT_KEY = "igniterv:sell-draft-v1";
const MAX_PHOTOS = 6;

type Draft = {
  step: number;
  kind: Kind;
  name: string;
  carCategory: string;
  equipCategory: EquipmentCategory;
  condition: "used" | "new";
  year: string;
  brand: string;
  partNumber: string;
  vehicleType: string;
  vehicleMake: string;
  vehicleModel: string;
  yearFrom: string;
  yearTo: string;
  importDate: string;
  countryOfOrigin: string;
  warranty: string;
  priceValue: string;
  openToRent: boolean;
  dailyRate: string;
  swapFor: string;
  swapBudget: string;
  paymentOptions: string[];
  description: string;
  imageUrls: string[];
  sellerName: string;
  phone: string;
  email: string;
};

function emptyDraft(customer: CustomerInfo): Draft {
  return {
    step: 0,
    kind: "car",
    name: "",
    carCategory: "suv",
    equipCategory: "exterior",
    condition: "used",
    year: "",
    brand: "",
    partNumber: "",
    vehicleType: "SUV",
    vehicleMake: "",
    vehicleModel: "",
    yearFrom: "",
    yearTo: "",
    importDate: "",
    countryOfOrigin: "",
    warranty: "",
    priceValue: "",
    openToRent: false,
    dailyRate: "",
    swapFor: "",
    swapBudget: "",
    paymentOptions: ["cash"],
    description: "",
    imageUrls: [],
    sellerName: customer?.name ?? "",
    phone: customer?.phone ?? "",
    email: customer?.email ?? "",
  };
}

function loadDraft(customer: CustomerInfo): Draft {
  const base = emptyDraft(customer);
  if (typeof window === "undefined") return base;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Draft>;
    const step =
      typeof parsed.step === "number" && parsed.step >= 0 && parsed.step < STEPS.length
        ? Math.floor(parsed.step)
        : 0;
    return {
      ...base,
      ...parsed,
      step,
      imageUrls: Array.isArray(parsed.imageUrls)
        ? parsed.imageUrls.filter((url): url is string => typeof url === "string").slice(0, MAX_PHOTOS)
        : [],
    };
  } catch {
    return base;
  }
}

function validateStep(draft: Draft, step: number): string | null {
  if (step === 1) {
    if (draft.name.trim().length < 2) return "Enter a name for the item.";
    if (draft.kind === "equipment") {
      if (!draft.vehicleMake.trim()) return "Enter the car make this part fits.";
      if (!draft.vehicleModel.trim()) return "Enter the car model this part fits.";
      if (!draft.yearFrom.trim()) return "Enter the first model year it fits.";
      if (
        draft.yearTo.trim() &&
        draft.yearFrom.trim() &&
        Number(draft.yearTo) < Number(draft.yearFrom)
      ) {
        return "Year to must be on or after Year from.";
      }
    }
  }
  if (step === 2) {
    const price = Number(draft.priceValue);
    if (!Number.isFinite(price) || price <= 0) {
      return "Enter a valid asking price in UGX.";
    }
    if (draft.kind === "swap" && draft.swapFor.trim().length < 3) {
      return "Tell us what you want to swap for.";
    }
    if (draft.kind === "car" && draft.openToRent) {
      const rate = Number(draft.dailyRate);
      if (!Number.isFinite(rate) || rate <= 0) {
        return "Enter a daily rental rate, or turn off “Also open to rent”.";
      }
    }
  }
  if (step === 5) {
    if (draft.sellerName.trim().length < 2) return "Enter your name.";
    if (draft.phone.trim().length < 9) return "Enter a phone number we can reach you on.";
    if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      return "Enter a valid email address, or leave it blank.";
    }
  }
  return null;
}

type SuccessState = { reference: string; name: string };

/**
 * Phone sell flow: a 7-step wizard (What → Details → Price → Photos → About →
 * Contact → Review) on top of the shared /api/sell backend. Step 1 is the tab
 * root; steps 2+ take over the AppBar (back chevron + step title) and hide the
 * tab bar. The draft survives reloads; the phone Back button walks one step.
 */
export default function SellFlowMobile({
  customer,
  cardEnabled = false,
}: {
  customer: CustomerInfo;
  cardEnabled?: boolean;
}) {
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(customer));
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<SuccessState | null>(null);
  const doneRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const step = draft.step;

  // Restore the draft after mount (SSR renders an empty step 1). Runs in a
  // microtask so it never cascades a synchronous render, same pattern as
  // CompareContext's localStorage hydration.
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const restored = loadDraft(customer);
      setDraft(restored);
      setHydrated(true);
      if (restored.step > 0) {
        try {
          window.history.pushState(
            { ...(window.history.state ?? {}), __sellStep: restored.step },
            "",
          );
        } catch {
          /* history is best-effort */
        }
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browser / gesture Back walks one step instead of leaving the screen.
  useEffect(() => {
    const onPop = () => {
      if (doneRef.current) return;
      const raw = (window.history.state as { __sellStep?: unknown } | null)?.__sellStep;
      const next =
        typeof raw === "number" && raw >= 0 && raw < STEPS.length ? raw : 0;
      setError("");
      setDraft((prev) => ({ ...prev, step: next }));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Persist the draft while the form is in progress.
  useEffect(() => {
    if (!hydrated || success) return;
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* storage unavailable */
    }
  }, [draft, hydrated, success]);

  // Steps 2+ take over the AppBar (back + title) and hide the tab bar.
  useEffect(() => {
    if (success || step === 0) {
      setScreenOverride(null);
      return;
    }
    setScreenOverride({
      back: true,
      hideTabBar: true,
      title: `${STEPS[step]} · ${step + 1}/${STEPS.length}`,
      onBack: () => window.history.back(),
    });
    return () => setScreenOverride(null);
  }, [step, success]);

  function patch(next: Partial<Draft>) {
    setError("");
    setDraft((prev) => ({ ...prev, ...next }));
  }

  function togglePaymentOption(value: string) {
    setDraft((prev) => {
      if (prev.paymentOptions.includes(value)) {
        const next = prev.paymentOptions.filter((p) => p !== value);
        return { ...prev, paymentOptions: next.length ? next : prev.paymentOptions };
      }
      return { ...prev, paymentOptions: [...prev.paymentOptions, value] };
    });
  }

  function goNext() {
    const message = validateStep(draft, step);
    if (message) {
      setError(message);
      return;
    }
    const next = Math.min(STEPS.length - 1, step + 1);
    setError("");
    setDraft((prev) => ({ ...prev, step: next }));
    try {
      window.history.pushState(
        { ...(window.history.state ?? {}), __sellStep: next },
        "",
      );
    } catch {
      /* history is best-effort */
    }
  }

  async function onPhotosPicked(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!picked.length) return;
    const room = MAX_PHOTOS - draft.imageUrls.length;
    if (room <= 0) {
      toast(`You can add up to ${MAX_PHOTOS} photos.`, "error");
      return;
    }
    setUploading(true);
    try {
      for (const file of picked.slice(0, room)) {
        if (!file.type.startsWith("image/")) {
          toast("Only image files can be added.", "error");
          continue;
        }
        const resized = await resizeImageFile(file);
        const url = await uploadSellPhoto(resized);
        setDraft((prev) => ({
          ...prev,
          imageUrls: [...prev.imageUrls, url].slice(0, MAX_PHOTOS),
        }));
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not upload that photo.", "error");
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    for (const checkStep of [1, 2, 5]) {
      const message = validateStep(draft, checkStep);
      if (message) {
        setError(message);
        setDraft((prev) => ({ ...prev, step: checkStep }));
        return;
      }
    }
    const rentable = draft.kind === "car" && draft.openToRent;
    const payload = {
      kind: draft.kind,
      name: draft.name.trim(),
      category: draft.kind === "equipment" ? draft.equipCategory : draft.carCategory,
      condition: draft.condition,
      year: draft.kind !== "equipment" && draft.year.trim() ? Number(draft.year) : undefined,
      brand: draft.kind === "equipment" ? draft.brand.trim() || undefined : undefined,
      partNumber: draft.kind === "equipment" ? draft.partNumber.trim() || undefined : undefined,
      vehicleType: draft.kind === "equipment" ? draft.vehicleType.trim() || undefined : undefined,
      vehicleMake: draft.kind === "equipment" ? draft.vehicleMake.trim() || undefined : undefined,
      vehicleModel: draft.kind === "equipment" ? draft.vehicleModel.trim() || undefined : undefined,
      yearFrom:
        draft.kind === "equipment" && draft.yearFrom.trim() ? Number(draft.yearFrom) : undefined,
      yearTo: draft.kind === "equipment" && draft.yearTo.trim() ? Number(draft.yearTo) : undefined,
      importDate: draft.kind === "equipment" ? draft.importDate.trim() || undefined : undefined,
      countryOfOrigin:
        draft.kind === "equipment" ? draft.countryOfOrigin.trim() || undefined : undefined,
      warranty: draft.kind === "equipment" ? draft.warranty.trim() || undefined : undefined,
      priceValue: Number(draft.priceValue),
      openToRent: rentable,
      dailyRate: rentable && draft.dailyRate.trim() ? Number(draft.dailyRate) : undefined,
      swapFor: draft.kind === "swap" ? draft.swapFor.trim() : undefined,
      swapBudget:
        draft.kind === "swap" && draft.swapBudget.trim()
          ? Number(draft.swapBudget)
          : undefined,
      paymentOptions: draft.kind === "equipment" ? undefined : draft.paymentOptions,
      description: draft.description.trim() || undefined,
      imageUrls: draft.imageUrls.length ? draft.imageUrls : undefined,
      sellerName: draft.sellerName.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim() || undefined,
    };

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/sell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        reference?: unknown;
        error?: unknown;
      };
      if (!res.ok) {
        setError(
          typeof json.error === "string"
            ? json.error
            : "Could not submit your listing. Please try again.",
        );
        return;
      }
      doneRef.current = true;
      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }
      setSuccess({ reference: String(json.reference ?? ""), name: payload.name });
      toast("Listing submitted", "success");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    doneRef.current = false;
    setSuccess(null);
    setError("");
    setDraft(emptyDraft(customer));
  }

  if (success) {
    return (
      <div className="sell-flow sell-result">
        <div className="sell-result__icon" aria-hidden="true">
          <IconCircleCheck size={34} stroke={1.8} />
        </div>
        <h1>Listing submitted</h1>
        <p>
          Thanks! We received your listing for <strong>{success.name}</strong>. Our team
          will review it and call you within 24 hours to confirm details before it goes
          live on the marketplace.
        </p>
        {success.reference ? (
          <span className="sell-result__ref">Ref {success.reference}</span>
        ) : null}
        <div className="sell-result__actions">
          <button type="button" className="btn-primary" onClick={reset}>
            List another item
          </button>
          <Link href="/marketplace" className="btn-outline">
            Browse marketplace
          </Link>
          <a
            href={whatsappMessage(
              `Hi Ignite RV, I submitted a listing (${success.reference}) for ${success.name}.`,
            )}
            className="btn-outline"
            target="_blank"
            rel="noopener noreferrer"
          >
            <IconBrandWhatsapp size={17} aria-hidden /> WhatsApp us
          </a>
        </div>
      </div>
    );
  }

  const isLast = step === STEPS.length - 1;

  return (
    <div className="sell-flow">
      <div>
        <span className="sell-flow__count">
          Step {step + 1} of {STEPS.length}
        </span>
        <div className="sell-flow__progress" aria-hidden="true">
          <span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>

      {step === 0 && (
        <div className="sell-flow__fields">
          <h1 className="sell-flow__title">What would you like to do?</h1>
          <div className="sell-flow__choices" role="group" aria-label="What are you selling?">
            <button
              type="button"
              className={`sell-choice${draft.kind === "car" ? " is-active" : ""}`}
              aria-pressed={draft.kind === "car"}
              onClick={() => patch({ kind: "car" })}
            >
              <IconCar size={26} stroke={1.7} aria-hidden />
              <strong>Sell a car</strong>
              <span>Cars, SUVs and pickups — for sale or rent</span>
            </button>
            <button
              type="button"
              className={`sell-choice${draft.kind === "equipment" ? " is-active" : ""}`}
              aria-pressed={draft.kind === "equipment"}
              onClick={() => patch({ kind: "equipment" })}
            >
              <IconTool size={26} stroke={1.7} aria-hidden />
              <strong>Sell parts or accessories</strong>
              <span>Parts, lighting, tyres, tools and more</span>
            </button>
            <button
              type="button"
              className={`sell-choice${draft.kind === "swap" ? " is-active" : ""}`}
              aria-pressed={draft.kind === "swap"}
              onClick={() => patch({ kind: "swap" })}
            >
              <IconArrowsExchange size={26} stroke={1.7} aria-hidden />
              <strong>Swap my car</strong>
              <span>Trade your car for another one from our lot</span>
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="sell-flow__fields">
          <h1 className="sell-flow__title">Details</h1>
          <FormField id="sell-name" label="Item name">
            <input
              id="sell-name"
              value={draft.name}
              onChange={(e) => patch({ name: e.target.value })}
              placeholder={
                draft.kind === "equipment"
                  ? "e.g. LED Headlight Assembly — Toyota RAV4"
                  : "e.g. Toyota Land Cruiser Prado TX"
              }
              autoComplete="off"
            />
          </FormField>
          <FormField id="sell-category" label="Category">
            {draft.kind === "car" ? (
              <select
                id="sell-category"
                value={draft.carCategory}
                onChange={(e) => patch({ carCategory: e.target.value })}
              >
                {CAR_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            ) : (
              <select
                id="sell-category"
                value={draft.equipCategory}
                onChange={(e) =>
                  patch({ equipCategory: e.target.value as EquipmentCategory })
                }
              >
                {Object.entries(equipmentCategoryLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </FormField>
          <FormField id="sell-condition" label="Condition">
            <select
              id="sell-condition"
              value={draft.condition}
              onChange={(e) =>
                patch({ condition: e.target.value as Draft["condition"] })
              }
            >
              <option value="used">Used</option>
              <option value="new">New</option>
            </select>
          </FormField>

          {draft.kind !== "equipment" ? (
            <FormField id="sell-year" label="Year" optional>
              <input
                id="sell-year"
                type="number"
                inputMode="numeric"
                min={1980}
                max={2030}
                value={draft.year}
                onChange={(e) => patch({ year: e.target.value })}
                placeholder="e.g. 2018"
              />
            </FormField>
          ) : (
            <>
              <FormField id="sell-make" label="Car make it fits">
                <input
                  id="sell-make"
                  value={draft.vehicleMake}
                  onChange={(e) => patch({ vehicleMake: e.target.value })}
                  placeholder="e.g. Toyota"
                />
              </FormField>
              <FormField id="sell-model" label="Car model it fits">
                <input
                  id="sell-model"
                  value={draft.vehicleModel}
                  onChange={(e) => patch({ vehicleModel: e.target.value })}
                  placeholder="e.g. RAV4"
                />
              </FormField>
              <div className="sell-flow__row">
                <FormField id="sell-year-from" label="Year from">
                  <input
                    id="sell-year-from"
                    type="number"
                    inputMode="numeric"
                    min={1980}
                    max={2030}
                    value={draft.yearFrom}
                    onChange={(e) => patch({ yearFrom: e.target.value })}
                    placeholder="2016"
                  />
                </FormField>
                <FormField id="sell-year-to" label="Year to" optional>
                  <input
                    id="sell-year-to"
                    type="number"
                    inputMode="numeric"
                    min={1980}
                    max={2030}
                    value={draft.yearTo}
                    onChange={(e) => patch({ yearTo: e.target.value })}
                    placeholder="2021"
                  />
                </FormField>
              </div>
              <details className="sell-flow__more">
                <summary>More fitment details (optional)</summary>
                <div className="sell-flow__fields">
                  <FormField id="sell-brand" label="Brand" optional>
                    <input id="sell-brand" value={draft.brand} onChange={(e) => patch({ brand: e.target.value })} placeholder="e.g. Denso" />
                  </FormField>
                  <FormField id="sell-part" label="Part number" optional>
                    <input id="sell-part" value={draft.partNumber} onChange={(e) => patch({ partNumber: e.target.value })} placeholder="e.g. TOY-81150-02A70" />
                  </FormField>
                  <FormField id="sell-import" label="Import date" optional>
                    <input id="sell-import" type="date" value={draft.importDate} onChange={(e) => patch({ importDate: e.target.value })} />
                  </FormField>
                  <FormField id="sell-origin" label="Country of origin" optional>
                    <input id="sell-origin" value={draft.countryOfOrigin} onChange={(e) => patch({ countryOfOrigin: e.target.value })} placeholder="e.g. Japan" />
                  </FormField>
                  <FormField id="sell-warranty" label="Warranty" optional>
                    <input id="sell-warranty" value={draft.warranty} onChange={(e) => patch({ warranty: e.target.value })} placeholder="e.g. 6 months" />
                  </FormField>
                </div>
              </details>
            </>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="sell-flow__fields">
          <h1 className="sell-flow__title">Price</h1>
          <FormField
            id="sell-price"
            label={draft.kind === "swap" ? "Your car's value (UGX)" : "Asking price (UGX)"}
          >
            <input
              id="sell-price"
              type="number"
              inputMode="numeric"
              min={1}
              value={draft.priceValue}
              onChange={(e) => patch({ priceValue: e.target.value })}
              placeholder={draft.kind === "equipment" ? "e.g. 480000" : "e.g. 35000000"}
            />
          </FormField>
          {draft.kind === "swap" && (
            <>
              <FormField id="sell-swap-for" label="What do you want to swap for?">
                <textarea
                  id="sell-swap-for"
                  rows={2}
                  value={draft.swapFor}
                  onChange={(e) => patch({ swapFor: e.target.value })}
                  placeholder="e.g. Toyota Premio 2016 or newer, automatic"
                />
              </FormField>
              <FormField id="sell-swap-budget" label="Cash you can add on top (UGX)" optional>
                <input
                  id="sell-swap-budget"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={draft.swapBudget}
                  onChange={(e) => patch({ swapBudget: e.target.value })}
                  placeholder="e.g. 8000000"
                />
              </FormField>
            </>
          )}
          {draft.kind === "car" && (
            <>
              <label className="sell-flow__check">
                <input
                  type="checkbox"
                  checked={draft.openToRent}
                  onChange={(e) => patch({ openToRent: e.target.checked })}
                />
                <span>Also open to renting it out</span>
              </label>
              {draft.openToRent && (
                <FormField id="sell-rate" label="Daily rental rate (UGX)">
                  <input
                    id="sell-rate"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={draft.dailyRate}
                    onChange={(e) => patch({ dailyRate: e.target.value })}
                    placeholder="e.g. 150000"
                  />
                </FormField>
              )}
            </>
          )}
          {draft.kind !== "equipment" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <span className="sell-flow__hint">How do you want to be paid?</span>
              {PAYMENT_OPTIONS.map(([value, label]) => {
                const checked = draft.paymentOptions.includes(value);
                const disabled = value === "card" && !cardEnabled;
                return (
                  <label
                    key={value}
                    className="sell-flow__check"
                    style={disabled ? { opacity: 0.5 } : undefined}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => togglePaymentOption(value)}
                    />
                    <span>
                      {label}
                      {disabled ? " (coming soon)" : ""}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="sell-flow__fields">
          <h1 className="sell-flow__title">Photos</h1>
          <p className="sell-flow__hint">
            Add up to {MAX_PHOTOS} clear photos. They are resized on your phone before
            upload.
          </p>
          <div className="sell-photos">
            {draft.imageUrls.map((url, index) => (
              <div className="sell-photo" key={url}>
                <Image
                  src={url}
                  alt={`Photo ${index + 1}`}
                  width={160}
                  height={160}
                  className="sell-photo__img"
                />
                <button
                  type="button"
                  className="sell-photo__remove"
                  aria-label={`Remove photo ${index + 1}`}
                  onClick={() =>
                    patch({ imageUrls: draft.imageUrls.filter((item) => item !== url) })
                  }
                >
                  <IconX size={16} aria-hidden />
                </button>
              </div>
            ))}
            {draft.imageUrls.length < MAX_PHOTOS && (
              <button
                type="button"
                className="sell-photo-add"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                <IconCamera size={22} aria-hidden />
                {uploading ? "Uploading…" : "Add photo"}
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="sell-photo-input"
            onChange={onPhotosPicked}
            aria-label="Add photos"
          />
        </div>
      )}

      {step === 4 && (
        <div className="sell-flow__fields">
          <h1 className="sell-flow__title">About it</h1>
          <FormField
            id="sell-desc"
            label="Description"
            optional
            hint={
              draft.kind === "car"
                ? "Condition, mileage, extras, service history…"
                : "Condition, what it fits, what's in the box…"
            }
          >
            <textarea
              id="sell-desc"
              rows={5}
              value={draft.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </FormField>
        </div>
      )}

      {step === 5 && (
        <div className="sell-flow__fields">
          <h1 className="sell-flow__title">Contact</h1>
          <FormField id="sell-seller" label="Your name">
            <input
              id="sell-seller"
              value={draft.sellerName}
              onChange={(e) => patch({ sellerName: e.target.value })}
              placeholder="Full name"
              autoComplete="name"
            />
          </FormField>
          <FormField id="sell-phone" label="Phone number">
            <input
              id="sell-phone"
              type="tel"
              inputMode="tel"
              value={draft.phone}
              onChange={(e) => patch({ phone: e.target.value })}
              placeholder="+256 7XX XXX XXX"
              autoComplete="tel"
            />
          </FormField>
          <FormField id="sell-email" label="Email" optional>
            <input
              id="sell-email"
              type="email"
              inputMode="email"
              value={draft.email}
              onChange={(e) => patch({ email: e.target.value })}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </FormField>
        </div>
      )}

      {step === 6 && (
        <div className="sell-flow__fields">
          <h1 className="sell-flow__title">Review</h1>
          <div className="sell-review">
            <div className="sell-review__row">
              <span>Item</span>
              <strong>{draft.name || "—"}</strong>
            </div>
            <div className="sell-review__row">
              <span>Type</span>
              <strong>
                {draft.kind === "car"
                  ? "Car"
                  : draft.kind === "swap"
                    ? "Car swap"
                    : "Parts & accessories"}
              </strong>
            </div>
            <div className="sell-review__row">
              <span>Asking price</span>
              <strong>
                {draft.priceValue
                  ? `UGX ${Number(draft.priceValue).toLocaleString("en-UG")}`
                  : "—"}
              </strong>
            </div>
            {draft.kind === "swap" && (
              <>
                <div className="sell-review__row">
                  <span>Swap for</span>
                  <strong>{draft.swapFor || "—"}</strong>
                </div>
                {draft.swapBudget ? (
                  <div className="sell-review__row">
                    <span>Cash on top</span>
                    <strong>{`UGX ${Number(draft.swapBudget).toLocaleString("en-UG")}`}</strong>
                  </div>
                ) : null}
              </>
            )}
            {draft.kind !== "equipment" && (
              <div className="sell-review__row">
                <span>Payment</span>
                <strong>
                  {draft.paymentOptions
                    .map((p) => sellPaymentOptionLabels[p as SellPaymentOption] ?? p)
                    .join(", ")}
                </strong>
              </div>
            )}
            {draft.kind === "car" && draft.openToRent && draft.dailyRate ? (
              <div className="sell-review__row">
                <span>Daily rate</span>
                <strong>{`UGX ${Number(draft.dailyRate).toLocaleString("en-UG")}`}</strong>
              </div>
            ) : null}
            <div className="sell-review__row">
              <span>Photos</span>
              <strong>{draft.imageUrls.length}</strong>
            </div>
            <div className="sell-review__row">
              <span>Contact</span>
              <strong>{draft.phone || "—"}</strong>
            </div>
          </div>
          <p className="sell-flow__hint">
            Listing is free. Our team reviews every submission before it goes live.
          </p>
        </div>
      )}

      {error ? (
        <p className="sell-flow__error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="sell-flow__foot">
        {isLast ? (
          <button
            type="button"
            className="btn-primary"
            onClick={submit}
            disabled={submitting}
          >
            {submitting ? "Submitting…" : "Submit listing"}
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={goNext}>
            Continue <IconArrowRight size={17} aria-hidden />
          </button>
        )}
        {step === 0 ? (
          <p className="sell-flow__hint">
            Rather talk to us? Call <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a>{" "}
            or{" "}
            <a
              href={whatsappMessage("Hi Ignite RV, I want to sell my car/equipment.")}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp
            </a>
            .
          </p>
        ) : null}
      </div>
    </div>
  );
}