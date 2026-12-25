"use client";

import PhoneContact from "./PhoneContact";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Booking, BookingStatus } from "@/lib/types";
import { bookingStatusLabels } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";

const STATUSES: BookingStatus[] = [
  "pending",
  "confirmed",
  "active",
  "completed",
  "cancelled",
];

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
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Booking[]) => {
        if (active) setBookings(data);
      })
      .catch(() => {});
    fetch("/api/dashboard/trips")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: LiveTrip[]) => {
        if (active) setTrips(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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

  const stats = useMemo(
    () => ({
      pending: bookings.filter((b) => b.status === "pending").length,
      active: bookings.filter(
        (b) => b.status === "confirmed" || b.status === "active",
      ).length,
      completed: bookings.filter((b) => b.status === "completed").length,
      revenue: bookings
        .filter((b) => ["confirmed", "active", "completed"].includes(b.status))
        .reduce((sum, b) => sum + b.total, 0),
    }),
    [bookings],
  );

  const filtered =
    statusFilter === "all"
      ? bookings
      : bookings.filter((b) => b.status === statusFilter);

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Rental Bookings</h2>
        <p>Confirm requests, track active rentals and record returns</p>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-value">{stats.pending}</div>
          <div className="stat-title">Awaiting confirmation</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.active}</div>
          <div className="stat-title">Confirmed / active</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.completed}</div>
          <div className="stat-title">Completed</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ fontSize: "1.35rem" }}>
            {formatUGX(stats.revenue)}
          </div>
          <div className="stat-title">Booked revenue</div>
        </div>
      </div>

      {trips.length > 0 && (
        <div style={{ marginBottom: "1rem" }}>
          {trips.map((t) => {
            const speed = t.view.live?.speedKph ?? t.view.summary.avgSpeedKph;
            const mins = Math.round(t.view.summary.durationS / 60);
            return (
              <div
                key={t.booking.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "0.75rem",
                  padding: "0.6rem 0.8rem",
                  background: "#141414",
                  border: "1px solid #2a2a2a",
                  borderRadius: "10px",
                  marginBottom: "0.5rem",
                }}
              >
                <div>
                  <strong>{t.booking.itemName}</strong>
                  <span style={{ color: "#888", fontSize: "0.8rem" }}>
                    {" "}
                    · {t.booking.customerName}
                    {t.view.simulated ? " · simulated" : ""}
                  </span>
                  <div style={{ color: "#888", fontSize: "0.8rem" }}>
                    {Math.round(speed)} km/h · {t.view.summary.distanceKm} km · {mins} min
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => tripAction(t.booking.id, "end")}
                >
                  End trip
                </button>
              </div>
            );
          })}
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

      <div className="dashboard-filters">
        <button
          type="button"
          className={`filter-btn${statusFilter === "all" ? " active" : ""}`}
          onClick={() => setStatusFilter("all")}
        >
          All ({bookings.length})
        </button>
        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            className={`filter-btn${statusFilter === status ? " active" : ""}`}
            onClick={() => setStatusFilter(status)}
          >
            {bookingStatusLabels[status]}
          </button>
        ))}
      </div>

      <div className="dashboard-table-wrap">
        {filtered.length === 0 ? (
          <p className="dashboard-empty">No bookings match this filter.</p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Requested</th>
                <th>Customer</th>
                <th>Item</th>
                <th>Rental dates</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id}>
                  <td>
                    {new Date(b.createdAt).toLocaleDateString("en-UG", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td>
                    <strong>{b.customerName}</strong>
                    <div style={{ color: "#888", fontSize: "0.8rem" }}>
                      <PhoneContact phone={b.phone} name={b.customerName} />
                      {b.email ? ` · ${b.email}` : ""}
                    </div>
                  </td>
                  <td>
                    <strong>{b.itemName}</strong>
                    <div style={{ color: "#888", fontSize: "0.8rem" }}>
                      {b.kind === "car_rental"
                        ? "Car rental"
                        : b.kind === "bike_rental"
                          ? "Bike rental"
                          : "Equipment rental"}
                    </div>
                    {b.pickupLocation && (
                      <div style={{ color: "#777", fontSize: "0.78rem" }}>
                        Pick-up: {b.pickupLocation}
                      </div>
                    )}
                    {b.notes && (
                      <div style={{ color: "#777", fontSize: "0.78rem" }}>
                        Note: {b.notes}
                      </div>
                    )}
                  </td>
                  <td>
                    {b.startDate} → {b.endDate}
                    <div style={{ color: "#888", fontSize: "0.8rem" }}>
                      {b.days} day{b.days !== 1 ? "s" : ""} ·{" "}
                      {formatUGX(b.dailyRate)}/day
                    </div>
                  </td>
                  <td>
                    <strong>{formatUGX(b.total)}</strong>
                    {b.deposit > 0 && (
                      <div style={{ color: "#888", fontSize: "0.78rem" }}>
                        + {formatUGX(b.deposit)} deposit
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`badge badge--${b.status}`}>
                      {bookingStatusLabels[b.status]}
                    </span>
                    <div style={{ marginTop: "0.4rem" }}>
                      {updating === b.id ? (
                        <span style={{ color: "#888", fontSize: "0.78rem" }}>
                          Saving…
                        </span>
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
                      <div
                        style={{
                          marginTop: "0.4rem",
                          display: "flex",
                          gap: "0.3rem",
                          flexWrap: "wrap",
                        }}
                      >
                        {b.status === "confirmed" && (
                          <button
                            type="button"
                            className="btn-outline"
                            style={{ fontSize: "0.75rem" }}
                            onClick={() => tripAction(b.id, "start")}
                          >
                            Start trip
                          </button>
                        )}
                        {b.status === "active" && (
                          <button
                            type="button"
                            className="btn-outline"
                            style={{ fontSize: "0.75rem" }}
                            onClick={() => tripAction(b.id, "end")}
                          >
                            End trip
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ fontSize: "0.75rem" }}
                          onClick={() => tripAction(b.id, "simulate")}
                        >
                          Simulate
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
