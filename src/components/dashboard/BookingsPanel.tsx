"use client";

import PhoneContact from "./PhoneContact";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Booking, BookingStatus } from "@/lib/types";
import { bookingStatusLabels } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

const STATUSES: BookingStatus[] = [
  "pending",
  "confirmed",
  "active",
  "completed",
  "cancelled",
];

/** ISO date (2027-03-01) → short "1 Mar" for compact table cells. */
function fmtDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-UG", { day: "numeric", month: "short" });
}

type LiveTrip = {
  booking: {
    id: string;
    kind: string;
    itemName: string;
    customerName: string;
    phone: string;
    status: string;
  };
  view: {
    active: boolean;
    simulated: boolean;
    startedAt?: string;
    endedAt?: string;
    live: { speedKph?: number } | null;
    summary: { distanceKm: number; maxSpeedKph: number; avgSpeedKph: number; durationS: number };
  };
};

export default function BookingsPanel() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | BookingStatus>("all");
  const [updating, setUpdating] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [trips, setTrips] = useState<LiveTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const loadTrips = useCallback(async () => {
    const res = await fetch("/api/dashboard/trips");
    if (res.ok) setTrips(await res.json());
  }, []);

  async function tripAction(id: string, action: "start" | "end" | "simulate") {
    setMsg("");
    const res = await fetch(`/api/dashboard/bookings/${id}/trip`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      setMsg(
        action === "end"
          ? "Trip ended and booking completed."
          : action === "start"
            ? "Trip started."
            : "Simulated trip started.",
      );
      setMsgType("ok");
    } else {
      const json = await res.json().catch(() => ({}));
      setMsg(json.error ?? "Could not update trip.");
      setMsgType("err");
    }
    loadTrips();
    load();
  }

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/bookings");
    if (res.ok) setBookings(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/bookings")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load bookings.");
        return res.json() as Promise<Booking[]>;
      })
      .then((data) => {
        if (active) {
          setBookings(data);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load bookings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    fetch("/api/dashboard/trips")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: LiveTrip[]) => {
        if (active) setTrips(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function updateStatus(id: string, status: BookingStatus) {
    setUpdating(id);
    setMsg("");
    const res = await fetch("/api/dashboard/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    setUpdating(null);
    if (res.ok) {
      setMsg("Booking status updated.");
      setMsgType("ok");
      load();
    } else {
      const json = await res.json().catch(() => ({}));
      setMsg(json.error ?? "Could not update booking.");
      setMsgType("err");
      load();
    }
  }

  const revenue = useMemo(
    () =>
      bookings
        .filter((b) => ["confirmed", "active", "completed"].includes(b.status))
        .reduce((sum, b) => sum + b.total, 0),
    [bookings],
  );

  const filtered =
    statusFilter === "all"
      ? bookings
      : bookings.filter((b) => b.status === statusFilter);

  const statusCount = (s: BookingStatus | "all") =>
    s === "all" ? bookings.length : bookings.filter((b) => b.status === s).length;

  return (
    <>
      <PageHead
        title="Bookings"
        sub="Confirm requests, track active rentals and record returns"
      />

      <KpiStrip
        label="Filter bookings"
        items={[
          {
            key: "all",
            label: "All bookings",
            value: statusCount("all"),
            active: statusFilter === "all",
            onSelect: () => setStatusFilter("all"),
          },
          ...STATUSES.map((s) => ({
            key: s,
            label: bookingStatusLabels[s],
            value: statusCount(s),
            active: statusFilter === s,
            onSelect: () => setStatusFilter(s),
          })),
        ]}
      />

      {trips.length > 0 && (
        <div style={{ marginBottom: "0.9rem" }}>
          <Panel title="Live trips" meta={`${trips.length} on the road`}>
            <ul className="dash-rows">
              {trips.map((t) => {
                const speed = t.view.live?.speedKph ?? t.view.summary.avgSpeedKph;
                const mins = Math.round(t.view.summary.durationS / 60);
                return (
                  <li key={t.booking.id} className="dash-row">
                    <span className="dash-row__main">
                      <strong>
                        {t.booking.itemName}
                        <span style={{ color: "#888", fontWeight: 400 }}>
                          {" "}
                          · {t.booking.customerName}
                          {t.view.simulated ? " · simulated" : ""}
                        </span>
                      </strong>
                      <span className="dash-row__sub">
                        {Math.round(speed)} km/h · {t.view.summary.distanceKm} km · {mins} min
                      </span>
                    </span>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ fontSize: "0.75rem" }}
                      onClick={() => tripAction(t.booking.id, "end")}
                    >
                      End trip
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>
      )}

      {msg && (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginBottom: "1rem", marginTop: 0 }}
        >
          {msg}
        </p>
      )}

      <Panel
        title="Bookings"
        meta={
          loading ? "Loading…" : `${filtered.length} shown · ${formatUGX(revenue)} booked value`
        }
      >
        {loading ? (
          <ListState kind="loading" rows={5} />
        ) : loadError ? (
          <ListState
            kind="error"
            message={loadError}
            onRetry={() => {
              setLoading(true);
              setLoadError(null);
              setReloadKey((k) => k + 1);
            }}
          />
        ) : filtered.length === 0 ? (
          <ListState
            kind="empty"
            message={
              bookings.length === 0 ? "No rental bookings yet." : "No bookings match this filter."
            }
            action={
              statusFilter !== "all" ? (
                <button
                  type="button"
                  className="dash-linkbtn"
                  onClick={() => setStatusFilter("all")}
                >
                  Clear filter
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
            <thead>
              <tr>
                <th>Requested</th>
                <th>Customer</th>
                <th>Item</th>
                <th>Rental dates</th>
                <th className="dash-num">Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => {
                const kindLabel =
                  b.kind === "car_rental"
                    ? "Car rental"
                    : b.kind === "bike_rental"
                      ? "Bike rental"
                      : "Equipment rental";
                const itemLine = [kindLabel, b.pickupLocation ? `Pick-up: ${b.pickupLocation}` : ""]
                  .filter(Boolean)
                  .join(" · ");
                return (
                <tr key={b.id}>
                  <td>
                    <span className="dash-cell__main">
                      {new Date(b.createdAt).toLocaleDateString("en-UG", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <span className="dash-cell__main dash-trunc" title={b.customerName}>
                        {b.customerName}
                      </span>
                      <span
                        className="dash-cell__sub dash-trunc"
                        title={[b.phone, b.email].filter(Boolean).join(" · ")}
                      >
                        <PhoneContact phone={b.phone} name={b.customerName} />
                        {b.email ? ` · ${b.email}` : ""}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <span
                        className="dash-cell__main dash-trunc"
                        title={[b.itemName, b.notes ? `Note: ${b.notes}` : ""]
                          .filter(Boolean)
                          .join("\n")}
                      >
                        {b.itemName}
                      </span>
                      <span className="dash-cell__sub dash-trunc" title={itemLine}>
                        {itemLine}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <span
                        className="dash-cell__main"
                        title={`${b.startDate} → ${b.endDate}`}
                      >
                        {fmtDay(b.startDate)} → {fmtDay(b.endDate)}
                      </span>
                      <span className="dash-cell__sub">
                        {b.days} day{b.days !== 1 ? "s" : ""} · {formatUGX(b.dailyRate)}/day
                      </span>
                    </div>
                  </td>
                  <td className="dash-num">
                    <div className="dash-cell dash-cell--end">
                      <span className="dash-cell__main">{formatUGX(b.total)}</span>
                      {b.deposit > 0 && (
                        <span className="dash-cell__sub">+ {formatUGX(b.deposit)} deposit</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="dash-status">
                      <span className={`badge badge--${b.status}`}>
                        {bookingStatusLabels[b.status]}
                      </span>
                      {updating === b.id ? (
                        <span className="dash-cell__sub">Saving…</span>
                      ) : (
                        <select
                          className="status-select"
                          value={b.status}
                          aria-label={`Update status for ${b.customerName}`}
                          onChange={(e) =>
                            updateStatus(b.id, e.target.value as BookingStatus)
                          }
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {bookingStatusLabels[s]}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    {(b.status === "confirmed" || b.status === "active") && (
                      <div className="dash-line dash-line--wrap" style={{ marginTop: "0.3rem" }}>
                        {b.status === "confirmed" && (
                          <button
                            type="button"
                            className="upload-btn upload-btn--ok"
                            onClick={() => tripAction(b.id, "start")}
                          >
                            Start trip
                          </button>
                        )}
                        {b.status === "active" && (
                          <button
                            type="button"
                            className="upload-btn upload-btn--ok"
                            onClick={() => tripAction(b.id, "end")}
                          >
                            End trip
                          </button>
                        )}
                        <button
                          type="button"
                          className="upload-btn"
                          onClick={() => tripAction(b.id, "simulate")}
                        >
                          Simulate
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}
      </Panel>
    </>
  );
}
