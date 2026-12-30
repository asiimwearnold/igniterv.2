"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  IconBell,
  IconCalendarEvent,
  IconCar,
  IconChevronRight,
  IconEye,
  IconEyeOff,
  IconHeart,
  IconId,
  IconLogout,
  IconMessageCircle,
  IconPhone,
  IconReceipt,
  IconSchool,
  IconSearch,
  IconStar,
  IconTag,
  IconTool,
  IconUserCircle,
} from "@tabler/icons-react";
import type {
  CustomerNotification,
  Enrollment,
  HostApplication,
  LicenseApplication,
  Order,
  PaymentMethod,
  PaymentStatus,
  Purpose,
  RepairReport,
  Review,
  SavedListing,
  SavedSearch,
  SellRequest,
  Submission,
} from "@/lib/types";
import {
  PURPOSES,
  paymentMethodLabels,
  paymentStatusLabels,
  purposeLabels,
  submissionTypeLabels,
} from "@/lib/types";
import { formatRate, formatUGX } from "@/lib/pricing";
import { listingSlug } from "@/lib/slug";
import { invalidateClientCache } from "@/lib/client-cache";
import SchoolTab from "./school/SchoolTab";
import LicenceTab from "./school/LicenceTab";
import ContinueLearningCard from "./school/ContinueLearningCard";
import TripCard from "./trips/TripCard";
import StatusStepper from "./account/StatusStepper";
import { hostSteps, mechanicSteps, orderSteps, sellSteps } from "@/lib/status-steps";
import PageSidebarLayout from "./PageSidebarLayout";
import { useIsPhone } from "@/hooks/useIsPhone";
import { useCall } from "./call/CallProvider";
import { Skeleton } from "./shell/Skeleton";
import { setScreenOverride } from "./shell/screen-store";

type AccountBooking = {
  id: string;
  kind: "car_rental" | "bike_rental" | "equipment_rental";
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
  mechanicId?: string;
  mechanicName?: string;
  vehicle: string;
  serviceType: string;
  preferredDate: string;
  preferredTime: string;
  status: string;
  repairReport?: RepairReport;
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

type AccountPayment = {
  id: string;
  ref: string;
  amount: number;
  status: PaymentStatus;
  method: PaymentMethod;
  instructions?: string;
  redirectUrl?: string;
  entityType: string;
  entityId: string;
  paidAt?: string;
};

type Overview = {
  customer: AccountCustomer;
  bookings: AccountBooking[];
  mechanicBookings: AccountMechanicBooking[];
  orders: Order[];
  payments: AccountPayment[];
  reseller?: {
    id: string;
    businessName: string;
    status: string;
    kind: string;
  } | null;
  savedListings: EnrichedSaved[];
  savedSearches: SavedSearch[];
  reviews: Review[];
  enrollments: Enrollment[];
  inquiries: Submission[];
  /** NIN is withheld by the API; only whether one is on file comes back. */
  licenseApplications: (Omit<LicenseApplication, "nationalId"> & {
    nationalIdOnFile?: boolean;
  })[];
  sellRequests: SellRequest[];
  hostApplications: HostApplication[];
  /** bookingId → { active, provider } for the rentals tab trip cards. */
  trips?: Record<string, { active: boolean; provider: string }>;
  /** Newest first: order, rental, service, listing and host updates. */
  notifications?: CustomerNotification[];
  notificationsUnread?: number;
};

type TabKey =
  | "updates"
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
  "updates",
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
  updates: "Updates",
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

/** Phone hub: which rows sit under which group heading. */
const HUB_GROUPS: { title: string; tabs: TabKey[] }[] = [
  {
    title: "Your activity",
    tabs: ["orders", "inquiries", "bookings", "services", "school", "license", "sell", "host"],
  },
  { title: "Saved", tabs: ["saved", "searches"] },
  { title: "You", tabs: ["updates", "reviews", "profile"] },
];

const TAB_ICONS: Record<TabKey, typeof IconHeart> = {
  updates: IconBell,
  orders: IconReceipt,
  inquiries: IconMessageCircle,
  bookings: IconCalendarEvent,
  services: IconTool,
  school: IconSchool,
  license: IconId,
  sell: IconTag,
  host: IconCar,
  saved: IconHeart,
  searches: IconSearch,
  reviews: IconStar,
  profile: IconUserCircle,
};

/** Human label for a notification's event type: "order.confirmed" → "Order". */
function updateKind(kind: string): string {
  switch (kind.split(".")[0]) {
    case "order":
      return "Order";
    case "booking":
      return "Rental";
    case "job":
      return "Service";
    case "listing":
      return "Listing";
    case "host":
      return "Host";
    default:
      return "Update";
  }
}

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
  const isPhone = useIsPhone();
  const { callMechanic } = useCall();
  const [data, setData] = useState<Overview | null>(null);
  const [tabChoice, setTabChoice] = useState<TabKey | null>(null);
  const [error, setError] = useState("");
  const [payBusy, setPayBusy] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState<string | null>(null);
  const [readBusy, setReadBusy] = useState(false);
  const requestedTab =
    initialTab && (TAB_ORDER as string[]).includes(initialTab)
      ? (initialTab as TabKey)
      : null;
  /** Phone: which section is pushed over the hub (null = the hub list). */
  const [section, setSection] = useState<TabKey | null>(requestedTab);

  // Phone: a deep link like /account?tab=school opens the section, and Back
  // lands on the hub instead of leaving the account. History entries keep the
  // URL in sync through replaceState (the same call the marketplace uses to
  // mirror its filters), so the page is never re-fetched.
  useEffect(() => {
    if (!isPhone) return;
    if (requestedTab) {
      try {
        window.history.replaceState(
          { ...(window.history.state ?? {}), __acct: null },
          "",
          "/account",
        );
        window.history.pushState(
          { ...(window.history.state ?? {}), __acct: requestedTab },
          "",
        );
        window.history.replaceState(
          { ...(window.history.state ?? {}), __acct: requestedTab },
          "",
          `/account?tab=${requestedTab}`,
        );
      } catch {
        /* history is best-effort */
      }
    }
    const onPop = () => {
      const raw = (window.history.state as { __acct?: unknown } | null)?.__acct;
      const next =
        typeof raw === "string" && (TAB_ORDER as string[]).includes(raw)
          ? (raw as TabKey)
          : null;
      setSection(next);
      try {
        window.history.replaceState(
          { ...(window.history.state ?? {}), __acct: next },
          "",
          next ? `/account?tab=${next}` : "/account",
        );
      } catch {
        /* history is best-effort */
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isPhone, requestedTab]);

  // Phone: an open section takes over the AppBar (back + section title) and
  // hides the tab bar.
  useEffect(() => {
    if (!isPhone || !section) {
      setScreenOverride(null);
      return;
    }
    setScreenOverride({
      back: true,
      hideTabBar: true,
      title: TAB_LABELS[section],
      onBack: () => window.history.back(),
    });
    return () => setScreenOverride(null);
  }, [isPhone, section]);

  /** Phone: push a section over the hub (one history entry, Back returns). */
  function openSection(tab: TabKey) {
    setSection(tab);
    try {
      window.history.pushState(
        { ...(window.history.state ?? {}), __acct: tab },
        "",
      );
      window.history.replaceState(
        { ...(window.history.state ?? {}), __acct: tab },
        "",
        `/account?tab=${tab}`,
      );
    } catch {
      /* history is best-effort */
    }
  }

  async function load() {
    try {
      const res = await fetch("/api/account/overview");
      if (!res.ok) throw new Error("load");
      const json: Overview = await res.json();
      setData(json);
      setError("");
    } catch {
      setError("Could not load your account right now.");
    }
  }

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

  async function enroll(courseId: string) {
    await fetch("/api/account/enrollments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId }),
    });
    await load();
  }

  async function updateTheoryStep(
    enrollmentId: string,
    stepId: string,
    status: "completed" | "not_started",
  ) {
    await fetch(`/api/account/enrollments/${enrollmentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stepId, status }),
    });
    await load();
  }

  const info = data?.customer ?? customer;
  const purposes = useMemo(
    () => info.purposes ?? customer.purposes ?? [],
    [info.purposes, customer.purposes],
  );

  const counts = useMemo<Record<TabKey, number>>(
    () => ({
      updates: data?.notificationsUnread ?? 0,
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
      // Updates and Profile exist for every account, whatever the purposes.
      if (t === "profile" || t === "updates") return true;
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

  const openSchool = () => (isPhone ? openSection("school") : setTab("school"));
  const goToLicence = () => (isPhone ? openSection("license") : setTab("license"));

  const isStudent = visibleTabs.includes("school");
  const homeEnrollment =
    data?.enrollments.find((e) => e.status === "active" || e.status === "paused") ?? null;

  /** Ask the server for a fresh checkout link (or manual instructions). */
  async function openPayment(payment: AccountPayment) {
    setPayBusy(payment.id);
    try {
      const res = await fetch(`/api/payments/${payment.id}/checkout`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return;
      const updated = json as AccountPayment;
      if (updated.redirectUrl) {
        window.location.href = updated.redirectUrl;
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              payments: prev.payments.map((p) =>
                p.id === updated.id ? { ...p, ...updated } : p,
              ),
            }
          : prev,
      );
    } catch {
      /* network: leave the payment as it was */
    } finally {
      setPayBusy(null);
    }
  }

  /** Cancel one of the customer's own pending/confirmed rental bookings. */
  async function cancelBooking(id: string) {
    if (!window.confirm("Cancel this booking?")) return;
    setCancelBusy(id);
    try {
      const res = await fetch(`/api/bookings/${id}`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return;
      setData((prev) =>
        prev
          ? {
              ...prev,
              bookings: prev.bookings.map((b) =>
                b.id === id ? { ...b, status: json.booking?.status ?? "cancelled" } : b,
              ),
            }
          : prev,
      );
    } catch {
      /* leave as-is on network errors */
    } finally {
      setCancelBusy(null);
    }
  }

  /** Mark every update as read (the bell count drops to zero). */
  async function markAllRead() {
    setReadBusy(true);
    try {
      const res = await fetch("/api/account/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = (await res.json().catch(() => ({}))) as {
        notifications?: CustomerNotification[];
        unread?: number;
      };
      if (!res.ok) return;
      setData((prev) =>
        prev
          ? {
              ...prev,
              notifications: Array.isArray(json.notifications)
                ? json.notifications
                : prev.notifications,
              notificationsUnread: typeof json.unread === "number" ? json.unread : 0,
            }
          : prev,
      );
    } catch {
      /* leave the list as it was on a network error */
    } finally {
      setReadBusy(false);
    }
  }

  /** One panel per account section: shared by the desktop tabs and the phone sections. */
  function renderPanel(tab: TabKey) {
    if (!data) return null;
    return (
      <>
        {tab === "updates" && (
          <div className="garage-panel">
            {(data.notifications ?? []).length === 0 ? (
              <div className="mp-empty">
                <p>
                  No updates yet. Order, rental, service, listing and host changes appear
                  here as they happen.
                </p>
              </div>
            ) : (
              <>
                {(data.notificationsUnread ?? 0) > 0 && (
                  <div className="garage-panel__head">
                    <p>{data.notificationsUnread} unread</p>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => void markAllRead()}
                      disabled={readBusy}
                    >
                      {readBusy ? "Marking…" : "Mark all read"}
                    </button>
                  </div>
                )}
                {(data.notifications ?? []).map((n) => (
                  <article
                    key={n.id}
                    className={`garage-card${n.readAt ? "" : " garage-card--unread"}`}
                  >
                    <div className="garage-card__main">
                      <span className="garage-card__kind">
                        {updateKind(n.kind)} · {dateLabel(n.createdAt)}
                      </span>
                      <h3>{n.title}</h3>
                      <p>{n.body}</p>
                    </div>
                    <div className="garage-card__side">
                      {!n.readAt && <span className="status-badge status-badge--pending">New</span>}
                      {n.href && (
                        <Link href={n.href} className="service-link">
                          View
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
              </>
            )}
          </div>
        )}
        {tab === "orders" && (
          <div className="garage-panel">
            {data.orders.length === 0 ? (
              <div className="mp-empty">
                <p>No orders yet.</p>
                <Link href="/equipment" className="btn-outline">Shop parts &amp; accessories</Link>
              </div>
            ) : (
              data.orders.map((order) => {
                const payment = (data.payments ?? []).find(
                  (p) => p.entityType === "order" && p.entityId === order.id,
                );
                const canPay =
                  payment &&
                  (payment.status === "pending" ||
                    payment.status === "failed" ||
                    payment.status === "expired");
                return (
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
                      <StatusStepper steps={orderSteps(order.status)} />
                      {payment && canPay && payment.instructions && (
                        <p>
                          {payment.ref} · {payment.instructions}
                        </p>
                      )}
                    </div>
                    <div className="garage-card__side">
                      <strong>{formatUGX(order.total)}</strong>
                      <span className={`status-badge status-badge--${order.status}`}>
                        {order.status}
                      </span>
                      {payment && (
                        <span
                          className={`status-badge status-badge--${
                            payment.status === "paid"
                              ? "completed"
                              : payment.status === "pending"
                                ? "pending"
                                : "cancelled"
                          }`}
                        >
                          {paymentStatusLabels[payment.status]}
                          {payment.status === "pending"
                            ? ` · ${paymentMethodLabels[payment.method]}`
                            : ""}
                        </span>
                      )}
                      {payment && canPay && (
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={() => openPayment(payment)}
                          disabled={payBusy === payment.id}
                        >
                          {payBusy === payment.id
                            ? "Opening…"
                            : payment.redirectUrl
                              ? "Pay now"
                              : "Payment details"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}

        {tab === "inquiries" && (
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

        {tab === "bookings" && (
          <div className="garage-panel">
            {data.bookings.length === 0 ? (
              <div className="mp-empty">
                <p>No rental bookings yet.</p>
                <Link href="/rent" className="btn-outline">Rent a car</Link>
              </div>
            ) : (
              data.bookings.map((b) => {
                const payment = (data.payments ?? []).find(
                  (p) => p.entityType === "booking" && p.entityId === b.id,
                );
                const canPay =
                  payment &&
                  (payment.status === "pending" ||
                    payment.status === "failed" ||
                    payment.status === "expired");
                return (
                  <div key={b.id}>
                  <article className="garage-card">
                    <div className="garage-card__main">
                      <span className="garage-card__kind">
                        {b.kind === "car_rental"
                          ? "Car rental"
                          : b.kind === "bike_rental"
                            ? "Bike rental"
                            : "Equipment rental"}
                      </span>
                      <h3>{b.itemName}</h3>
                      <p>
                        {b.startDate} → {b.endDate} · {b.days} day{b.days !== 1 ? "s" : ""}
                        {b.pickupLocation ? ` · ${b.pickupLocation}` : ""}
                      </p>
                      {payment && canPay && payment.instructions && (
                        <p>
                          {payment.ref} · {payment.instructions}
                        </p>
                      )}
                    </div>
                    <div className="garage-card__side">
                      <strong>{formatUGX(b.total)}</strong>
                      <span className={`status-badge status-badge--${b.status}`}>
                        {statusText(b.status)}
                      </span>
                      {payment && (
                        <span
                          className={`status-badge status-badge--${
                            payment.status === "paid"
                              ? "completed"
                              : payment.status === "pending"
                                ? "pending"
                                : "cancelled"
                          }`}
                        >
                          {paymentStatusLabels[payment.status]}
                          {payment.status === "pending"
                            ? ` · ${paymentMethodLabels[payment.method]}`
                            : ""}
                        </span>
                      )}
                      {payment && canPay && (
                        <button
                          type="button"
                          className="inv-clear-btn"
                          onClick={() => openPayment(payment)}
                          disabled={payBusy === payment.id}
                        >
                          {payBusy === payment.id
                            ? "Opening…"
                            : payment.redirectUrl
                              ? `Pay now · ${formatUGX(payment.amount)}`
                              : "Payment details"}
                        </button>
                      )}
                      {(b.status === "pending" || b.status === "confirmed") && (
                        <button
                          type="button"
                          className="inv-clear-btn"
                          disabled={cancelBusy === b.id}
                          onClick={() => cancelBooking(b.id)}
                        >
                          {cancelBusy === b.id ? "Cancelling…" : "Cancel booking"}
                        </button>
                      )}
                    </div>
                  </article>
                  {data.trips?.[b.id] && <TripCard bookingId={b.id} />}
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "services" && (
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
                    <StatusStepper steps={mechanicSteps(b.status)} />
                    {b.repairReport && (
                      <p>
                        Repair report: {b.repairReport.summary}
                        {b.repairReport.parts ? ` · Parts: ${b.repairReport.parts}` : ""}
                        {b.repairReport.inspection
                          ? ` · Post-repair inspection ${b.repairReport.inspection.score}/100`
                          : ""}
                      </p>
                    )}
                  </div>
                  <div className="garage-card__side">
                    <span className={`status-badge status-badge--${b.status}`}>
                      {statusText(b.status)}
                    </span>
                    {b.mechanicId && (
                      <button
                        type="button"
                        className="btn-outline garage-call"
                        onClick={() => callMechanic(b.mechanicId!)}
                      >
                        <IconPhone size={16} aria-hidden /> Call
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        )}


        {tab === "school" && (
          <SchoolTab
            enrollments={data.enrollments}
            student={{ name: info.name, phone: info.phone }}
            onEnroll={enroll}
            onUpdateTheoryStep={updateTheoryStep}
            onNavigateToLicence={goToLicence}
          />
        )}

        {tab === "license" && <LicenceTab applications={data.licenseApplications} />}

        {tab === "sell" && (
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
                      {r.kind === "car"
                        ? "Car"
                        : r.kind === "swap"
                          ? "Car swap"
                          : "Part / accessory"}{" "}
                      · {dateLabel(r.createdAt)}
                    </span>
                    <h3>{r.name}</h3>
                    <p>
                      {r.price}
                      {r.reviewNote ? ` · ${r.reviewNote}` : ""}
                    </p>
                    <StatusStepper steps={sellSteps(r.status)} />
                    {r.inspection && (
                      <p>
                        Inspection {r.inspection.score}/100
                        {r.inspection.items?.some((i) => !i.passed)
                          ? ` · failed: ${r.inspection.items
                              .filter((i) => !i.passed)
                              .map((i) => i.label)
                              .join(", ")}`
                          : " · all checks passed"}
                        {r.inspection.notes ? ` · ${r.inspection.notes}` : ""}
                      </p>
                    )}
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
            <p className="sell-note" style={{ marginTop: "1rem" }}>
              {data.reseller ? (
                <>
                  Reseller account: <strong>{data.reseller.businessName}</strong> (
                  {statusText(data.reseller.status)}) —{" "}
                  <Link href="/partner" className="service-link" style={{ marginTop: 0 }}>
                    open the Partner Portal ↗
                  </Link>
                </>
              ) : (
                <>
                  Selling as a business?{" "}
                  <Link
                    href="/partners#partner-apply"
                    className="service-link"
                    style={{ marginTop: 0 }}
                  >
                    Become an equipment reseller ↗
                  </Link>
                </>
              )}
            </p>
          </div>
        )}

        {tab === "host" && (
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
                    <StatusStepper steps={hostSteps(h.status)} />
                  </div>
                  <div className="garage-card__side">
                    <span className={`status-badge status-badge--${h.status}`}>
                      {statusText(h.status)}
                    </span>
                    {h.publishedListingId && (
                      <Link
                        href={`/listings/${listingSlug(h.carName, h.publishedListingId)}`}
                        className="service-link"
                        style={{ marginTop: 0 }}
                      >
                        View rental listing
                      </Link>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        )}


        {tab === "saved" && (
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

        {tab === "searches" && (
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


        {tab === "reviews" && (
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
                      {review.title ? `: ${review.title}` : ""}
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

        {tab === "profile" && (
          <ProfileSection
            customer={info}
            onUpdated={(updated: AccountCustomer) =>
              setData((prev) => (prev ? { ...prev, customer: updated } : prev))
            }
          />
        )}
      </>
    );
  }

  return (
    <div className={`inner-page${isPhone && section ? " inner-page--section" : ""}`}>
      <div className="inner-page__hero">
        <div className="inner-page__hero-inner">
          <div className="section-label">My Account</div>
          <h1 className="inner-page__title">
            Hi, <em>{info.name.split(" ")[0]}</em>
          </h1>
          <p className="inner-page__sub">
            Your orders, bookings, school, licence, listings and saved items: all in one place.
          </p>
          {isPhone ? (
            <div className="acct-id">
              <span className="acct-id__text">
                {info.email} · {info.phone}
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
              <span>{info.email}</span>
              <span aria-hidden>·</span>
              <span>{info.phone}</span>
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
            {error && <p className="sell-form-error">{error}</p>}
            {!data ? (
              <div className="acct-skel" aria-hidden="true">
                {Array.from({ length: 7 }).map((_, i) => (
                  <Skeleton key={i} className="acct-skel__row" />
                ))}
              </div>
            ) : section ? (
              <div className="acct-panel">
                {section === "profile" ? (
                  <ProfileSection
                    customer={info}
                    onUpdated={(updated: AccountCustomer) =>
                      setData((prev) => (prev ? { ...prev, customer: updated } : prev))
                    }
                    onSignOut={signOut}
                  />
                ) : (
                  renderPanel(section)
                )}
              </div>
            ) : (
              <>
                {isStudent && (
                  <ContinueLearningCard enrollment={homeEnrollment} onOpen={openSchool} />
                )}
                <div
                  className="acct-hub"
                  role="navigation"
                  aria-label="Account sections"
                >
                {HUB_GROUPS.map((group) => {
                  const rows = group.tabs.filter((t) => visibleTabs.includes(t));
                  if (rows.length === 0) return null;
                  return (
                    <div key={group.title} className="acct-group">
                      <h2 className="acct-group__title">{group.title}</h2>
                      <div className="acct-rows">
                        {rows.map((t) => {
                          const Icon = TAB_ICONS[t];
                          return (
                            <button
                              key={t}
                              type="button"
                              className="acct-row"
                              onClick={() => openSection(t)}
                            >
                              <span className="acct-row__icon" aria-hidden>
                                <Icon size={20} stroke={1.8} />
                              </span>
                              <span className="acct-row__label">{TAB_LABELS[t]}</span>
                              {counts[t] > 0 && (
                                <span className="acct-row__count">{counts[t]}</span>
                              )}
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
                  );
                })}
                </div>
              </>
            )}
          </div>
        ) : (
        <PageSidebarLayout active="account">
          {error && <p className="sell-form-error">{error}</p>}

          {isStudent && (
            <ContinueLearningCard enrollment={homeEnrollment} onOpen={openSchool} />
          )}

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
            renderPanel(activeTab)
          )}
        </PageSidebarLayout>
        )}
      </div>
    </div>
  );
}


function ProfileSection({
  customer,
  onUpdated,
  onSignOut,
}: {
  customer: AccountCustomer;
  onUpdated: (updated: AccountCustomer) => void;
  /** Phone only: sign out from the bottom of the profile section. */
  onSignOut?: () => void;
}) {
  const isPhone = useIsPhone();
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone);
  const [selected, setSelected] = useState<Purpose[]>(customer.purposes ?? []);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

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
            {isPhone ? (
              <span className="pw-wrap">
                <input
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowCurrent((v) => !v);
                  }}
                  aria-label={showCurrent ? "Hide current password" : "Show current password"}
                  aria-pressed={showCurrent}
                >
                  {showCurrent ? (
                    <IconEyeOff size={18} aria-hidden />
                  ) : (
                    <IconEye size={18} aria-hidden />
                  )}
                </button>
              </span>
            ) : (
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            )}
          </label>
          <label className="sell-field">
            <span>New password</span>
            {isPhone ? (
              <span className="pw-wrap">
                <input
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowNew((v) => !v);
                  }}
                  aria-label={showNew ? "Hide new password" : "Show new password"}
                  aria-pressed={showNew}
                >
                  {showNew ? (
                    <IconEyeOff size={18} aria-hidden />
                  ) : (
                    <IconEye size={18} aria-hidden />
                  )}
                </button>
              </span>
            ) : (
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
            )}
          </label>
        </div>
        <div className="sell-form-actions" style={{ marginTop: "1rem" }}>
          <button type="submit" className="btn-primary" disabled={pwSaving}>
            {pwSaving ? "Updating…" : "Update password"}
          </button>
        </div>
      </form>

      {isPhone && onSignOut && (
        <div className="acct-signout-row">
          <button type="button" className="acct-signout-btn" onClick={onSignOut}>
            <IconLogout size={18} stroke={1.9} aria-hidden />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

