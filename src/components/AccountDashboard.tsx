"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type {
  HostApplication,
  LicenseApplication,
  Order,
  Purpose,
  Review,
  SavedListing,
  SavedSearch,
  SellRequest,
  Submission,
} from "@/lib/types";
import { PURPOSES, purposeLabels, submissionTypeLabels } from "@/lib/types";
import { formatRate, formatUGX } from "@/lib/pricing";
import { listingSlug } from "@/lib/slug";
import { invalidateClientCache } from "@/lib/client-cache";
import PageSidebarLayout from "./PageSidebarLayout";

type AccountBooking = {
  id: string;
  kind: "car_rental" | "equipment_rental";
  itemName: string;
  startDate: string;
  endDate: string;
  days: number;
  total: number;
  status: string;
  pickupLocation?: string;
};

type AccountMechanicBooking = {
  id: string;
  mechanicName?: string;
  vehicle: string;
  serviceType: string;
  preferredDate: string;
  preferredTime: string;
  status: string;
};

type EnrichedSaved = SavedListing & {
  listing: {
    name: string;
    imageUrl: string;
    price: string;
    available: boolean;
    href: string;
  } | null;
};

type AccountCustomer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  purposes: Purpose[];
  createdAt: string;
};

type Overview = {
  customer: AccountCustomer;
  bookings: AccountBooking[];
  mechanicBookings: AccountMechanicBooking[];
  orders: Order[];
  savedListings: EnrichedSaved[];
  savedSearches: SavedSearch[];
  reviews: Review[];
  enrollments: Submission[];
  inquiries: Submission[];
  licenseApplications: LicenseApplication[];
  sellRequests: SellRequest[];
  hostApplications: HostApplication[];
};

type TabKey =
  | "orders"
  | "inquiries"
  | "bookings"
  | "services"
  | "school"
  | "license"
  | "sell"
  | "host"
  | "saved"
  | "searches"
  | "reviews"
  | "profile";

/** Which account tabs each purpose brings to the front. */
const PURPOSE_TABS: Record<Purpose, TabKey[]> = {
  buy_parts: ["orders", "inquiries", "saved", "searches"],
  buy_car: ["inquiries", "saved", "searches", "orders"],
  rent: ["bookings", "saved", "searches"],
  sell: ["sell"],
  host: ["host"],
  driving_school: ["school"],
  license: ["license"],
  mechanic_service: ["services"],
};

const TAB_ORDER: TabKey[] = [
  "orders",
  "inquiries",
  "bookings",
  "services",
  "school",
  "license",
  "sell",
  "host",
  "saved",
  "searches",
  "reviews",
  "profile",
];

const TAB_LABELS: Record<TabKey, string> = {
  orders: "Orders",
  inquiries: "Enquiries",
  bookings: "Rentals",
  services: "Service bookings",
  school: "School",
  license: "Licence",
  sell: "My listings",
  host: "Hosting",
  saved: "Saved items",
  searches: "Saved searches",
  reviews: "My reviews",
  profile: "Profile",
};

const LEGACY_TABS: TabKey[] = ["orders", "bookings", "saved", "searches", "reviews"];

function dateLabel(iso: string) {
  return new Date(iso).toLocaleDateString("en-UG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusText(status: string) {
  return status.replace(/_/g, " ");
}

export default function AccountDashboard({
  customer,
  initialTab,
}: {
  customer: AccountCustomer;
  /** Deep link from signup / purpose landing: /account?tab=school */
  initialTab?: string;
}) {
  const router = useRouter();
  const [data, setData] = useState<Overview | null>(null);
  const [tabChoice, setTabChoice] = useState<TabKey | null>(null);
  const [error, setError] = useState("");
  const requestedTab =
    initialTab && (TAB_ORDER as string[]).includes(initialTab)
      ? (initialTab as TabKey)
      : null;

  useEffect(() => {
    let active = true;
    fetch("/api/account/overview")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("load"))))
      .then((json: Overview) => {
        if (active) setData(json);
      })
      .catch(() => {
        if (active) setError("Could not load your account right now.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function signOut() {
    await fetch("/api/auth/customer/logout", { method: "POST" });
    invalidateClientCache();
    router.push("/");
    router.refresh();
  }

  async function removeSavedListing(listingId: string) {
    await fetch(
      `/api/account/saved-listings?listingId=${encodeURIComponent(listingId)}`,
      { method: "DELETE" },
    );
    setData((prev) =>
      prev
        ? {
            ...prev,
            savedListings: prev.savedListings.filter((s) => s.listingId !== listingId),
          }
        : prev,
    );
  }

  async function removeSavedSearch(id: string) {
    await fetch(`/api/account/saved-searches?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setData((prev) =>
      prev
        ? { ...prev, savedSearches: prev.savedSearches.filter((s) => s.id !== id) }
        : prev,
    );
  }

  const info = data?.customer ?? customer;
  const purposes = useMemo(
    () => info.purposes ?? customer.purposes ?? [],
    [info.purposes, customer.purposes],
  );

  const counts = useMemo<Record<TabKey, number>>(
    () => ({
      orders: data?.orders.length ?? 0,
      inquiries: data?.inquiries.length ?? 0,
      bookings: data?.bookings.length ?? 0,
      services: data?.mechanicBookings.length ?? 0,
      school: data?.enrollments.length ?? 0,
      license: data?.licenseApplications.length ?? 0,
      sell: data?.sellRequests.length ?? 0,
      host: data?.hostApplications.length ?? 0,
      saved: data?.savedListings.length ?? 0,
      searches: data?.savedSearches.length ?? 0,
      reviews: data?.reviews.length ?? 0,
      profile: 0,
    }),
    [data],
  );

  const visibleTabs = useMemo(() => {
    const order: TabKey[] = [];
    const add = (t: TabKey) => {
      if (!order.includes(t)) order.push(t);
    };
    for (const p of purposes) for (const t of PURPOSE_TABS[p]) add(t);
    for (const t of TAB_ORDER) add(t);
    return order.filter((t) => {
      if (t === "profile") return true;
      if (counts[t] > 0) return true;
      if (purposes.length === 0) return LEGACY_TABS.includes(t);
      return purposes.some((p) => PURPOSE_TABS[p].includes(t));
    });
  }, [purposes, counts]);

  const firstWithData = visibleTabs.find((t) => counts[t] > 0) ?? null;
  const activeTab: TabKey =
    (tabChoice && visibleTabs.includes(tabChoice) ? tabChoice : null) ??
    (requestedTab && visibleTabs.includes(requestedTab) ? requestedTab : null) ??
    firstWithData ??
    visibleTabs[0] ??
    "profile";
  const setTab = (t: TabKey) => setTabChoice(t);

  return (
    <div className="inner-page">
      <div className="inner-page__hero">
        <div className="inner-page__hero-inner">
          <div className="section-label">My Account</div>
          <h1 className="inner-page__title">
            Hi, <em>{info.name.split(" ")[0]}</em>
          </h1>
          <p className="inner-page__sub">
            Your orders, bookings, school, licence, listings and saved items — all in one place.
          </p>
          <div className="garage-profile">
            <span>{info.email}</span>
            <span aria-hidden>·</span>
            <span>{info.phone}</span>
            <button type="button" className="garage-signout" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </div>

      <div className="inner-page__body">
        <PageSidebarLayout active="account">
          {error && <p className="sell-form-error">{error}</p>}

          <div className="mp-tabs" role="tablist" aria-label="Account sections">
            {visibleTabs.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={activeTab === t}
                className={`mp-tab${activeTab === t ? " active" : ""}`}
                onClick={() => setTab(t)}
              >
                {TAB_LABELS[t]}
                {counts[t] > 0 && <span className="mp-tab__count">{counts[t]}</span>}
              </button>
            ))}
          </div>

          {!data ? (
            !error && <p className="mp-empty">Loading your account…</p>
          ) : (
            <>
              {activeTab === "orders" && (
                <div className="garage-panel">
                  {data.orders.length === 0 ? (
                    <div className="mp-empty">
                      <p>No orders yet.</p>
                      <Link href="/equipment" className="btn-outline">Shop parts &amp; accessories</Link>
                    </div>
                  ) : (
                    data.orders.map((order) => (
                      <article key={order.id} className="garage-card">
                        <div className="garage-card__main">
                          <span className="garage-card__kind">
                            Order · {order.id.slice(0, 8).toUpperCase()} ·{" "}
                            {order.fulfilment === "delivery" ? "Delivery" : "Pick-up at Nakawa"}
                          </span>
                          <h3>
                            {order.items.map((i) => `${i.name} × ${i.quantity}`).join(", ")}
                          </h3>
                          <p>
                            {dateLabel(order.createdAt)}
                            {order.deliveryAddress ? ` · ${order.deliveryAddress}` : ""}
                          </p>
                        </div>
                        <div className="garage-card__side">
                          <strong>{formatUGX(order.total)}</strong>
                          <span className={`status-badge status-badge--${order.status}`}>
                            {order.status}
                          </span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}

              {activeTab === "inquiries" && (
                <div className="garage-panel">
                  {data.inquiries.length === 0 ? (
                    <div className="mp-empty">
                      <p>No enquiries yet.</p>
                      <Link href="/marketplace" className="btn-outline">Browse the marketplace</Link>
                    </div>
                  ) : (
                    data.inquiries.map((inq) => (
                      <article key={inq.id} className="garage-card">
                        <div className="garage-card__main">
                          <span className="garage-card__kind">{submissionTypeLabels[inq.type]}</span>
                          <h3>
                            {inq.metadata?.item ?? inq.metadata?.service ?? inq.message?.slice(0, 70) ?? "Enquiry"}
                          </h3>
                          <p>{dateLabel(inq.createdAt)}</p>
                        </div>
                        <div className="garage-card__side">
                          <span className={`status-badge status-badge--${inq.status}`}>
                            {statusText(inq.status)}
                          </span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}

              {activeTab === "bookings" && (
                <div className="garage-panel">
                  {data.bookings.length === 0 ? (
                    <div className="mp-empty">
                      <p>No rental bookings yet.</p>
                      <Link href="/rent" className="btn-outline">Rent a car</Link>
                    </div>
                  ) : (
                    data.bookings.map((b) => (
                      <article key={b.id} className="garage-card">
                        <div className="garage-card__main">
                          <span className="garage-card__kind">
                            {b.kind === "car_rental" ? "Car rental" : "Equipment rental"}
                          </span>
                          <h3>{b.itemName}</h3>
                          <p>
                            {b.startDate} → {b.endDate} · {b.days} day{b.days !== 1 ? "s" : ""}
                            {b.pickupLocation ? ` · ${b.pickupLocation}` : ""}
                          </p>
                        </div>
                        <div className="garage-card__side">
                          <strong>{formatUGX(b.total)}</strong>
                          <span className={`status-badge status-badge--${b.status}`}>
                            {statusText(b.status)}
                          </span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}

              {activeTab === "services" && (
                <div className="garage-panel">
                  {data.mechanicBookings.length === 0 ? (
                    <div className="mp-empty">
                      <p>No mechanic bookings yet.</p>
                      <Link href="/mechanics" className="btn-outline">Book a mechanic</Link>
                    </div>
                  ) : (
                    data.mechanicBookings.map((b) => (
                      <article key={b.id} className="garage-card">
                        <div className="garage-card__main">
                          <span className="garage-card__kind">Mechanic</span>
                          <h3>{b.serviceType}</h3>
                          <p>
                            {b.vehicle} · {b.preferredDate} ({b.preferredTime})
                            {b.mechanicName ? ` · ${b.mechanicName}` : ""}
                          </p>
                        </div>
                        <div className="garage-card__side">
                          <span className={`status-badge status-badge--${b.status}`}>
                            {statusText(b.status)}
                          </span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}


              {activeTab === "school" && (
                <div className="garage-panel">
                  {data.enrollments.length === 0 ? (
                    <div className="mp-empty">
                      <p>No driving-school enrolment yet.</p>
                      <Link href="/school" className="btn-outline">View packages</Link>
                    </div>
                  ) : (
                    data.enrollments.map((e) => (
                      <article key={e.id} className="garage-card">
                        <div className="garage-card__main">
                          <span className="garage-card__kind">
                            Driving school · {e.type === "license_help" ? "Licence help" : "Enrolment"}
                          </span>
                          <h3>{e.metadata?.package ?? "Driving package"}</h3>
                          <p>
                            {dateLabel(e.createdAt)}
                            {e.message ? ` · ${e.message}` : ""}
                          </p>
                        </div>
                        <div className="garage-card__side">
                          <span className={`status-badge status-badge--${e.status}`}>
                            {statusText(e.status)}
                          </span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}

              {activeTab === "license" && (
                <div className="garage-panel">
                  {data.licenseApplications.length === 0 ? (
                    <div className="mp-empty">
                      <p>No licence application yet.</p>
                      <Link href="/licenses" className="btn-outline">Start an application</Link>
                    </div>
                  ) : (
                    data.licenseApplications.map((l) => (
                      <article key={l.id} className="garage-card">
                        <div className="garage-card__main">
                          <span className="garage-card__kind">
                            Licence · {l.licenseType} · ref {l.id.slice(0, 8).toUpperCase()}
                          </span>
                          <h3>{statusText(l.stage)}</h3>
                          <p>Applied {dateLabel(l.createdAt)}</p>
                        </div>
                        <div className="garage-card__side">
                          <span className={`status-badge status-badge--${l.stage}`}>
                            {statusText(l.stage)}
                          </span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}

              {activeTab === "sell" && (
                <div className="garage-panel">
                  {data.sellRequests.length === 0 ? (
                    <div className="mp-empty">
                      <p>No listings submitted yet.</p>
                      <Link href="/sell" className="btn-outline">List your car or parts</Link>
                    </div>
                  ) : (
                    data.sellRequests.map((r) => (
                      <article key={r.id} className="garage-card">
                        <div className="garage-card__main">
                          <span className="garage-card__kind">
                            {r.kind === "car" ? "Car" : "Part / accessory"} · {dateLabel(r.createdAt)}
                          </span>
                          <h3>{r.name}</h3>
                          <p>
                            {r.price}
                            {r.reviewNote ? ` · ${r.reviewNote}` : ""}
                          </p>
                        </div>
                        <div className="garage-card__side">
                          <span className={`status-badge status-badge--${r.status}`}>
                            {statusText(r.status)}
                          </span>
                          {r.publishedId && (
                            <Link
                              href={`/listings/${listingSlug(r.name, r.publishedId)}`}
                              className="service-link"
                              style={{ marginTop: 0 }}
                            >
                              View listing
                            </Link>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}

              {activeTab === "host" && (
                <div className="garage-panel">
                  {data.hostApplications.length === 0 ? (
                    <div className="mp-empty">
                      <p>No host application yet.</p>
                      <Link href="/hosts" className="btn-outline">See host plans</Link>
                    </div>
                  ) : (
                    data.hostApplications.map((h) => (
                      <article key={h.id} className="garage-card">
                        <div className="garage-card__main">
                          <span className="garage-card__kind">
                            Host application · {dateLabel(h.createdAt)}
                          </span>
                          <h3>{h.carName}</h3>
                          <p>
                            {formatRate(h.expectedDailyRate)}/day · plan {h.planId}
                            {h.reviewNote ? ` · ${h.reviewNote}` : ""}
                          </p>
                        </div>
                        <div className="garage-card__side">
                          <span className={`status-badge status-badge--${h.status}`}>
                            {statusText(h.status)}
                          </span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}


              {activeTab === "saved" && (
                <div className="garage-panel">
                  {data.savedListings.length === 0 ? (
                    <div className="mp-empty">
                      <p>No saved cars or equipment yet.</p>
                      <Link href="/marketplace" className="btn-outline">Browse marketplace</Link>
                    </div>
                  ) : (
                    <div className="mp-grid">
                      {data.savedListings.map((saved) => (
                        <article key={saved.id} className="garage-saved">
                          {saved.listing ? (
                            <>
                              <Link href={saved.listing.href} className="garage-saved__img">
                                <Image
                                  src={saved.listing.imageUrl}
                                  alt={saved.listing.name}
                                  fill
                                  sizes="280px"
                                />
                              </Link>
                              <div className="garage-saved__body">
                                <Link href={saved.listing.href} className="garage-saved__name">
                                  {saved.listing.name}
                                </Link>
                                <span className="mp-card__price">{saved.listing.price}</span>
                                {!saved.listing.available && (
                                  <span className="status-badge status-badge--cancelled">
                                    Unavailable
                                  </span>
                                )}
                                <button
                                  type="button"
                                  className="inv-clear-btn"
                                  onClick={() => removeSavedListing(saved.listingId)}
                                >
                                  Remove
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="garage-saved__body">
                              <span>Listing no longer available.</span>
                              <button
                                type="button"
                                className="inv-clear-btn"
                                onClick={() => removeSavedListing(saved.listingId)}
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "searches" && (
                <div className="garage-panel">
                  {data.savedSearches.length === 0 ? (
                    <div className="mp-empty">
                      <p>No saved searches yet.</p>
                      <Link href="/marketplace" className="btn-outline">Search the marketplace</Link>
                    </div>
                  ) : (
                    data.savedSearches.map((search) => (
                      <article key={search.id} className="garage-card">
                        <div className="garage-card__main">
                          <span className="garage-card__kind">Saved search</span>
                          <h3>{search.label}</h3>
                          <p>
                            {Object.entries(search.filters)
                              .filter(([, v]) => v && v !== "all")
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(" · ") || `Query: ${search.query || "all listings"}`}
                          </p>
                        </div>
                        <div className="garage-card__side">
                          <Link
                            href={search.href}
                            className="btn-primary"
                            style={{ padding: "0.55rem 1rem", fontSize: "0.8rem" }}
                          >
                            Run search
                          </Link>
                          <button
                            type="button"
                            className="inv-clear-btn"
                            onClick={() => removeSavedSearch(search.id)}
                          >
                            Remove
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}


              {activeTab === "reviews" && (
                <div className="garage-panel">
                  {data.reviews.length === 0 ? (
                    <div className="mp-empty">
                      <p>You haven&apos;t written any reviews yet.</p>
                      <Link href="/marketplace" className="btn-outline">Find something to review</Link>
                    </div>
                  ) : (
                    data.reviews.map((review) => (
                      <article key={review.id} className="garage-card">
                        <div className="garage-card__main">
                          <span className="garage-card__kind">Review</span>
                          <h3>
                            {"★".repeat(review.rating)}
                            {review.title ? ` — ${review.title}` : ""}
                          </h3>
                          <p>{review.body}</p>
                        </div>
                        <div className="garage-card__side">
                          <span className="garage-card__kind">{dateLabel(review.createdAt)}</span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}

              {activeTab === "profile" && (
                <ProfileSection
                  customer={info}
                  onUpdated={(updated: AccountCustomer) =>
                    setData((prev) => (prev ? { ...prev, customer: updated } : prev))
                  }
                />
              )}
            </>
          )}
        </PageSidebarLayout>
      </div>
    </div>
  );
}


function ProfileSection({
  customer,
  onUpdated,
}: {
  customer: AccountCustomer;
  onUpdated: (updated: AccountCustomer) => void;
}) {
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone);
  const [selected, setSelected] = useState<Purpose[]>(customer.purposes ?? []);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, purposes: selected }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({
          ok: false,
          text: typeof json.error === "string" ? json.error : "Could not save your profile.",
        });
        return;
      }
      onUpdated(json.customer as AccountCustomer);
      invalidateClientCache("/api/auth/customer/me");
      setMsg({ ok: true, text: "Profile saved." });
    } catch {
      setMsg({ ok: false, text: "Network error. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  async function savePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPwSaving(true);
    setPwMsg(null);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwMsg({
          ok: false,
          text: typeof json.error === "string" ? json.error : "Could not change your password.",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setPwMsg({ ok: true, text: "Password updated." });
    } catch {
      setPwMsg({ ok: false, text: "Network error. Please try again." });
    } finally {
      setPwSaving(false);
    }
  }

  function togglePurpose(p: Purpose) {
    setSelected((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  return (
    <div className="garage-panel">
      <form className="sell-form-card" onSubmit={saveProfile}>
        <h2 className="mech-form-title">Profile</h2>
        {msg && (
          <p className={msg.ok ? "sell-note" : "sell-form-error"} role="status">
            {msg.text}
          </p>
        )}
        <div className="sell-form-grid">
          <label className="sell-field">
            <span>Full name</span>
            <input name="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          </label>
          <label className="sell-field">
            <span>Phone number</span>
            <input name="phone" value={phone} onChange={(e) => setPhone(e.target.value)} required minLength={9} />
          </label>
          <label className="sell-field sell-field--full">
            <span>Email</span>
            <input name="email" value={customer.email} readOnly disabled />
          </label>
        </div>
        <p className="sell-note" style={{ marginTop: "1rem", marginBottom: "0.5rem" }}>
          What do you use Ignite RV for? This decides which sections show in your account.
        </p>
        <div className="inventory-pills" role="group" aria-label="Account purposes">
          {PURPOSES.map((p) => (
            <button
              key={p}
              type="button"
              className={`inv-pill${selected.includes(p) ? " active" : ""}`}
              aria-pressed={selected.includes(p)}
              onClick={() => togglePurpose(p)}
            >
              {purposeLabels[p]}
            </button>
          ))}
        </div>
        <div className="sell-form-actions" style={{ marginTop: "1rem" }}>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>

      <form className="sell-form-card" onSubmit={savePassword}>
        <h2 className="mech-form-title">Change password</h2>
        {pwMsg && (
          <p className={pwMsg.ok ? "sell-note" : "sell-form-error"} role="status">
            {pwMsg.text}
          </p>
        )}
        <div className="sell-form-grid">
          <label className="sell-field">
            <span>Current password</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </label>
          <label className="sell-field">
            <span>New password</span>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </label>
        </div>
        <div className="sell-form-actions" style={{ marginTop: "1rem" }}>
          <button type="submit" className="btn-primary" disabled={pwSaving}>
            {pwSaving ? "Updating…" : "Update password"}
          </button>
        </div>
      </form>
    </div>
  );
}

