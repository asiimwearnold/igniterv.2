"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  IconChevronRight,
  IconClipboardList,
  IconCoin,
  IconLayoutDashboard,
  IconLogout,
  IconPackage,
  IconReceipt,
  IconUserCircle,
} from "@tabler/icons-react";
import type { SafeProvider } from "@/lib/providers-store";
import {
  providerKindLabels,
  providerServiceOptions,
  providerStatusLabels,
} from "@/lib/types";
import { SITE, whatsappMessage } from "@/lib/site";
import { mechanicHref } from "@/lib/slug";
import { useIsPhone } from "@/hooks/useIsPhone";
import { setScreenOverride } from "@/components/shell/screen-store";
import ResellerListings from "./partner/ResellerListings";
import ResellerOrders from "./partner/ResellerOrders";
import ResellerPayouts from "./partner/ResellerPayouts";
import MechanicRequests from "./partner/MechanicRequests";

type TabKey = "overview" | "listings" | "orders" | "payouts" | "requests" | "profile";

const TAB_LABELS: Record<TabKey, string> = {
  overview: "Overview",
  listings: "Listings",
  orders: "Orders",
  payouts: "Payouts",
  requests: "Requests",
  profile: "Profile",
};

const TAB_ICONS: Record<TabKey, typeof IconLayoutDashboard> = {
  overview: IconLayoutDashboard,
  listings: IconPackage,
  orders: IconReceipt,
  payouts: IconCoin,
  requests: IconClipboardList,
  profile: IconUserCircle,
};

export default function PartnerPortal({
  provider: initial,
}: {
  provider: SafeProvider;
}) {
  const router = useRouter();
  const isPhone = useIsPhone();
  const isReseller = initial.kind === "equipment_reseller";
  const [provider, setProvider] = useState(initial);
  /** Desktop tab. */
  const [tab, setTab] = useState<TabKey>("overview");
  /** Phone: which section is pushed over the hub (null = hub list). */
  const [section, setSection] = useState<TabKey | null>(null);

  const tabs: TabKey[] = isReseller
    ? ["overview", "listings", "orders", "payouts", "profile"]
    : initial.kind === "mechanic"
      ? ["overview", "requests", "profile"]
      : ["overview", "profile"];

  // Phone: an open section takes over the AppBar (back + section title) and
  // hides the tab bar, matching the account screens.
  useEffect(() => {
    if (!isPhone || !section) {
      setScreenOverride(null);
      return;
    }
    setScreenOverride({
      back: true,
      hideTabBar: true,
      title: TAB_LABELS[section],
      onBack: () => setSection(null),
    });
    return () => setScreenOverride(null);
  }, [isPhone, section]);

  async function signOut() {
    await fetch("/api/partner/logout", { method: "POST" });
    router.push("/partners");
    router.refresh();
  }

  function openSection(next: TabKey) {
    if (isPhone) setSection(next);
    else setTab(next);
  }

  function renderPanel(current: TabKey) {
    if (current === "overview") {
      return (
        <OverviewPanel
          provider={provider}
          isReseller={isReseller}
          onOpen={openSection}
        />
      );
    }
    if (current === "profile") {
      return <ProfilePanel provider={provider} onUpdated={setProvider} />;
    }
    if (current === "requests") return <MechanicRequests />;
    if (current === "listings") return <ResellerListings />;
    if (current === "orders") return <ResellerOrders />;
    if (current === "payouts") return <ResellerPayouts />;
    return null;
  }

  const kindLabel = providerKindLabels[provider.kind];

  return (
    <div className={`inner-page${isPhone && section ? " inner-page--section" : ""}`}>
      <div className="inner-page__hero">
        <div className="inner-page__hero-inner">
          <div className="section-label">Partner Portal · {kindLabel}</div>
          <h1 className="inner-page__title">{provider.businessName}</h1>
          <p className="inner-page__sub">
            {isReseller
              ? "Manage your listings, follow orders and track payouts."
              : "Track your approval status and keep your partner profile up to date."}
          </p>
          {isPhone ? (
            <div className="acct-id">
              <span className="acct-id__text">
                {provider.email} · {provider.contactName}
              </span>
              <button
                type="button"
                className="acct-id__signout"
                onClick={signOut}
                aria-label="Sign out"
                title="Sign out"
              >
                <IconLogout size={19} stroke={1.9} aria-hidden />
              </button>
            </div>
          ) : (
            <div className="garage-profile">
              <span>{provider.contactName}</span>
              <span aria-hidden>·</span>
              <span>{provider.email}</span>
              <button type="button" className="garage-signout" onClick={signOut}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="inner-page__body">
        {isPhone ? (
          <div className="acct-phone">
            {section ? (
              <div className="acct-panel">{renderPanel(section)}</div>
            ) : (
              <div
                className="acct-hub"
                role="navigation"
                aria-label="Partner sections"
              >
                <div className="acct-group">
                  <h2 className="acct-group__title">Partner portal</h2>
                  <div className="acct-rows">
                    {tabs.map((t) => {
                      const Icon = TAB_ICONS[t];
                      return (
                        <button
                          key={t}
                          type="button"
                          className="acct-row"
                          onClick={() => setSection(t)}
                        >
                          <span className="acct-row__icon" aria-hidden>
                            <Icon size={20} stroke={1.8} />
                          </span>
                          <span className="acct-row__label">{TAB_LABELS[t]}</span>
                          <IconChevronRight
                            size={17}
                            stroke={2}
                            className="acct-row__chevron"
                            aria-hidden
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="partner-join">
            <div className="mp-tabs" role="tablist" aria-label="Partner sections">
              {tabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  className={`mp-tab${tab === t ? " active" : ""}`}
                  onClick={() => setTab(t)}
                >
                  {TAB_LABELS[t]}
                </button>
              ))}
            </div>
            {renderPanel(tab)}
          </div>
        )}
      </div>
    </div>
  );
}

function OverviewPanel({
  provider,
  isReseller,
  onOpen,
}: {
  provider: SafeProvider;
  isReseller: boolean;
  onOpen: (tab: TabKey) => void;
}) {
  const reference = provider.id.slice(0, 8).toUpperCase();
  const kindLabel = providerKindLabels[provider.kind];
  return (
    <section className={`partner-status partner-status--${provider.status}`}>
      <span className={`badge badge--${provider.status}`}>
        {providerStatusLabels[provider.status]}
      </span>
      {provider.status === "pending" && (
        <>
          <h2>Application under review</h2>
          <p>
            Thanks {provider.contactName}! We&apos;ve received{" "}
            <strong>{provider.businessName}</strong>&apos;s application as a{" "}
            <strong>{kindLabel}</strong>. Our partnerships team reviews new partners within
            one business day — we&apos;ll call or email <strong>{provider.email}</strong>{" "}
            once you&apos;re approved.
          </p>
          <p className="sell-note">
            Reference: PROV-{reference}. You can keep updating your details in the Profile
            tab while you wait.
          </p>
        </>
      )}
      {provider.status === "approved" && (
        <>
          <h2>You&apos;re an approved Ignite RV partner</h2>
          {isReseller ? (
            <>
              <p>
                You&apos;re approved to sell car equipment with Ignite RV. Add your parts
                under <strong>Listings</strong> — our team checks and publishes them to the
                store. Orders and payouts appear automatically as customers buy.
              </p>
              <div className="car-modal__cta-row">
                <button
                  type="button"
                  className="btn-primary car-modal__cta-btn"
                  onClick={() => onOpen("listings")}
                >
                  Manage listings
                </button>
                <button
                  type="button"
                  className="car-modal__cta-btn car-modal__cta-btn--outline"
                  onClick={() => onOpen("orders")}
                >
                  View orders
                </button>
                <button
                  type="button"
                  className="car-modal__cta-btn car-modal__cta-btn--outline"
                  onClick={() => onOpen("payouts")}
                >
                  Payouts
                </button>
              </div>
            </>
          ) : provider.kind === "mechanic" ? (
            <>
              <p>
                <strong>{provider.businessName}</strong> is now live in the mechanics
                directory. Customers can find you, see your services and send
                booking requests — new requests appear in your{" "}
                <strong>Requests</strong> tab (and we email you), and any profile
                edits you save here update your listing.
              </p>
              <div className="car-modal__cta-row">
                <button
                  type="button"
                  className="btn-primary car-modal__cta-btn"
                  onClick={() => onOpen("requests")}
                >
                  View booking requests
                </button>
                {provider.publishedId && (
                  <Link
                    href={mechanicHref(provider.contactName, provider.publishedId)}
                    className="car-modal__cta-btn"
                  >
                    View your public profile ↗
                  </Link>
                )}
                <Link href="/mechanics" className="car-modal__cta-btn">
                  View mechanics directory ↗
                </Link>
                <a
                  href={whatsappMessage(
                    `Hi Ignite RV, I'm an approved partner (${provider.businessName}).`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="car-modal__cta-btn car-modal__cta-btn--outline"
                >
                  WhatsApp the team
                </a>
              </div>
            </>
          ) : (
            <>
              <p>
                You&apos;re approved as a driving instructor. Our driving school team will
                contact you about learner and refresher lesson referrals.
              </p>
              <div className="car-modal__cta-row">
                <Link href="/school" className="car-modal__cta-btn">
                  See the driving school ↗
                </Link>
                <a
                  href={whatsappMessage(
                    `Hi Ignite RV, I'm an approved driving instructor (${provider.businessName}).`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="car-modal__cta-btn car-modal__cta-btn--outline"
                >
                  WhatsApp the team
                </a>
              </div>
            </>
          )}
        </>
      )}
      {provider.status === "rejected" && (
        <>
          <h2>Application not approved</h2>
          <p>
            {provider.reviewNote ??
              "Our team couldn't verify your details this time."}{" "}
            Update your profile in the Profile tab and resubmit — we&apos;ll take another
            look within one business day.
          </p>
          <p className="sell-note">
            Reference: PROV-{reference}. Questions? Call {SITE.phoneDisplay}.
          </p>
        </>
      )}
    </section>
  );
}

function ProfilePanel({
  provider,
  onUpdated,
}: {
  provider: SafeProvider;
  onUpdated: (updated: SafeProvider) => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [services, setServices] = useState<string[]>(provider.services);
  const [saving, setSaving] = useState<"save" | "resubmit" | null>(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const options = providerServiceOptions[provider.kind];
  const kindLabel = providerKindLabels[provider.kind];

  function toggleService(service: string) {
    setServices((prev) =>
      prev.includes(service) ? prev.filter((s) => s !== service) : [...prev, service],
    );
  }

  async function submit(action: "save" | "resubmit") {
    const form = formRef.current;
    if (!form) return;
    setError("");
    setMsg("");
    if (services.length === 0) {
      setError("Keep at least one service selected.");
      return;
    }
    const data = new FormData(form);
    const priceRaw = String(data.get("priceFrom") || "").trim();
    const priceFrom = priceRaw ? Number(priceRaw) : undefined;
    if (priceFrom !== undefined && (!Number.isFinite(priceFrom) || priceFrom <= 0)) {
      setError("Enter a valid from-price, or leave it blank.");
      return;
    }

    setSaving(action);
    try {
      const res = await fetch("/api/partner/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: String(data.get("businessName") || "").trim(),
          contactName: String(data.get("contactName") || "").trim(),
          phone: String(data.get("phone") || "").trim(),
          location: String(data.get("location") || "").trim(),
          description: String(data.get("description") || "").trim() || undefined,
          services,
          priceFrom,
          action,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof json.error === "string" ? json.error : "Could not save changes.",
        );
        return;
      }
      const updated = json.provider as SafeProvider;
      onUpdated(updated);
      setServices(updated.services ?? services);
      setMsg(
        action === "resubmit"
          ? "Profile saved and resubmitted — our team will review it again."
          : updated.status === "approved" && updated.kind === "mechanic"
            ? "Profile saved — your public directory listing is updated."
            : "Profile saved.",
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(null);
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submit("save");
  }

  return (
    <section className="mech-booking">
      <div className="mech-block__head">
        <h2>
          {provider.status === "approved"
            ? "Edit your partner profile"
            : "Your partner profile"}
        </h2>
        <p>
          Keep your details accurate — customers and our team rely on them
          {provider.status === "approved" && provider.kind === "mechanic"
            ? ", and saving updates your public listing"
            : ""}
          .
        </p>
      </div>
      <form ref={formRef} className="sell-form-card" onSubmit={onSubmit}>
        <div className="sell-form-grid">
          <label className="sell-field">
            <span>Business / garage name</span>
            <input
              name="businessName"
              defaultValue={provider.businessName}
              required
              minLength={2}
            />
          </label>
          <label className="sell-field">
            <span>Contact person</span>
            <input
              name="contactName"
              defaultValue={provider.contactName}
              required
              minLength={2}
            />
          </label>
          <label className="sell-field">
            <span>Phone number</span>
            <input
              type="tel"
              name="phone"
              defaultValue={provider.phone}
              required
              minLength={9}
            />
          </label>
          <label className="sell-field">
            <span>Area / location</span>
            <input
              name="location"
              defaultValue={provider.location}
              required
              minLength={2}
            />
          </label>
          <label className="sell-field">
            <span>From-price (UGX, optional)</span>
            <input
              type="number"
              name="priceFrom"
              min={1}
              step={5000}
              defaultValue={provider.priceFrom ?? ""}
            />
          </label>
          <label className="sell-field sell-field--full">
            <span>About your business (optional)</span>
            <textarea
              name="description"
              rows={2}
              defaultValue={provider.description ?? ""}
            />
          </label>
          <div className="sell-field sell-field--full">
            <span>Services / specialities</span>
            <div className="partner-service-grid">
              {options.map((s) => (
                <label key={s} className="partner-service">
                  <input
                    type="checkbox"
                    checked={services.includes(s)}
                    onChange={() => toggleService(s)}
                  />
                  <span>{s}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
        {error && (
          <p className="sell-form-error" role="alert">
            {error}
          </p>
        )}
        {msg && (
          <p className="partner-ok" role="status">
            {msg}
          </p>
        )}
        <div className="sell-form-actions">
          <button type="submit" className="btn-primary" disabled={saving !== null}>
            {saving === "save" ? "Saving…" : "Save changes"}
          </button>
          {provider.status === "rejected" && (
            <button
              type="button"
              className="btn-outline"
              disabled={saving !== null}
              onClick={() => submit("resubmit")}
            >
              {saving === "resubmit" ? "Resubmitting…" : "Save & resubmit for review"}
            </button>
          )}
        </div>
        <p className="sell-note">
          Signed in as {provider.email}. Partner type: {kindLabel} — call{" "}
          {SITE.phoneDisplay} to change it.
        </p>
      </form>
    </section>
  );
}
