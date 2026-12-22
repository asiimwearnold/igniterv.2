"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Mechanic,
  MechanicBooking,
  MechanicBookingStatus,
} from "@/lib/types";
import {
  mechanicBookingStatusLabels,
  mechanicServiceTypes,
  serviceLocationLabels,
} from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import {
  INSPECTION_STANDARD,
  evaluateInspection,
} from "@/lib/inspection-standard";
import InspectionFields, {
  inspectionInputFromForm,
} from "./InspectionFields";

type EditingMechanic = Partial<Mechanic> & { id: string };

const BOOKING_STATUSES: MechanicBookingStatus[] = [
  "pending",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
];

export default function MechanicsPanel() {
  const [bookings, setBookings] = useState<MechanicBooking[]>([]);
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [view, setView] = useState<"bookings" | "mechanics">("bookings");
  const [editing, setEditing] = useState<EditingMechanic | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [reportFor, setReportFor] = useState<MechanicBooking | null>(null);
  const reportFormRef = useRef<HTMLFormElement>(null);

  const loadBookings = useCallback(async () => {
    const res = await fetch("/api/dashboard/mechanics/bookings");
    if (res.ok) setBookings(await res.json());
  }, []);

  const loadMechanics = useCallback(async () => {
    const res = await fetch("/api/dashboard/mechanics");
    if (res.ok) setMechanics(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/dashboard/mechanics/bookings").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/dashboard/mechanics").then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([bookingData, mechanicData]) => {
        if (!active) return;
        setBookings(Array.isArray(bookingData) ? bookingData : []);
        setMechanics(Array.isArray(mechanicData) ? mechanicData : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function updateBookingStatus(id: string, status: MechanicBookingStatus) {
    // Gate: completing a job needs a repair report with a passing post-repair inspection.
    if (status === "completed") {
      const booking = bookings.find((b) => b.id === id);
      if (booking && !booking.repairReport) {
        setMsg(
          "Add a repair report with a post-repair inspection before completing this booking.",
        );
        setMsgType("err");
        setReportFor(booking);
        return;
      }
    }
    setBusy(id);
    setMsg("");
    const res = await fetch("/api/dashboard/mechanics/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    setBusy(null);
    if (res.ok) {
      setMsg("Booking status updated.");
      setMsgType("ok");
      loadBookings();
    } else {
      const json = await res.json().catch(() => ({}));
      setMsg(json.error ?? "Could not update booking.");
      setMsgType("err");
    }
  }

  async function submitReport(complete: boolean) {
    const form = reportFormRef.current;
    if (!form || !reportFor) return;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const inspection = inspectionInputFromForm(data);
    const costRaw = String(data.get("cost") || "").trim();
    setBusy(reportFor.id);
    setMsg("");
    const res = await fetch("/api/dashboard/mechanics/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: reportFor.id,
        ...(complete ? { status: "completed" } : {}),
        repairReport: {
          summary: String(data.get("summary") || "").trim(),
          parts: String(data.get("parts") || "").trim() || undefined,
          cost: costRaw ? Number(costRaw) : undefined,
          inspection,
        },
      }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setMsg(
        complete
          ? `Repair report saved, post-repair inspection passed (${json.evaluation?.score ?? "—"}/100) and booking completed.`
          : `Repair report saved${
              json.evaluation
                ? ` — inspection ${json.evaluation.score}/100 (${json.evaluation.ok ? "meets standard" : "does not meet standard yet"})`
                : ""
            }.`,
      );
      setMsgType("ok");
      setReportFor(null);
      loadBookings();
    } else {
      setMsg(json.error ?? "Could not save repair report.");
      setMsgType("err");
    }
  }

  function addNewMechanic() {
    setEditing({
      id: `mech-${Date.now().toString(36)}`,
      name: "",
      garage: "",
      specialty: "",
      services: [],
      location: "",
      rating: 4.5,
      reviews: 0,
      jobsDone: 0,
      priceFrom: 50000,
      available: true,
      featured: false,
    });
    setMsg("");
    setView("mechanics");
  }

  async function saveMechanic(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    setMsg("");
    const data = new FormData(e.currentTarget);
    const services = data.getAll("services").map(String).filter(Boolean);
    const priceFrom = Number(data.get("priceFrom"));

    if (services.length === 0) {
      setMsg("Select at least one service this mechanic offers.");
      setMsgType("err");
      return;
    }
    if (!Number.isFinite(priceFrom) || priceFrom <= 0) {
      setMsg("From-price must be a positive number.");
      setMsgType("err");
      return;
    }

    const payload = {
      id: editing.id,
      name: String(data.get("name") || "").trim(),
      garage: String(data.get("garage") || "").trim(),
      specialty: String(data.get("specialty") || "").trim(),
      bio: String(data.get("bio") || "").trim() || undefined,
      services,
      location: String(data.get("location") || "").trim(),
      rating: Math.min(5, Math.max(0, Number(data.get("rating") || 0))),
      reviews: Math.max(0, Math.round(Number(data.get("reviews") || 0))),
      jobsDone: Math.max(0, Math.round(Number(data.get("jobsDone") || 0))),
      priceFrom,
      phone: String(data.get("phone") || "").trim() || undefined,
      available: data.get("available") === "true",
      featured: data.get("featured") === "true",
    };

    setSaving(true);
    const res = await fetch("/api/dashboard/mechanics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) {
      setMsg("Mechanic saved.");
      setMsgType("ok");
      setEditing(null);
      loadMechanics();
    } else {
      const json = await res.json().catch(() => ({}));
      setMsg(json.error ?? "Save failed.");
      setMsgType("err");
    }
  }

  async function removeMechanic(id: string, name: string) {
    if (!confirm(`Remove "${name}" from the mechanics directory?`)) return;
    setBusy(id);
    const res = await fetch(`/api/dashboard/mechanics?id=${id}`, {
      method: "DELETE",
    });
    setBusy(null);
    if (res.ok) {
      setMsg(`"${name}" removed.`);
      setMsgType("ok");
      loadMechanics();
    } else {
      setMsg("Delete failed.");
      setMsgType("err");
    }
  }

  const stats = useMemo(
    () => ({
      pending: bookings.filter((b) => b.status === "pending").length,
      inProgress: bookings.filter(
        (b) => b.status === "confirmed" || b.status === "in_progress",
      ).length,
      completed: bookings.filter((b) => b.status === "completed").length,
    }),
    [bookings],
  );

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "1rem",
          flexWrap: "wrap",
        }}
      >
        <div className="dashboard-page-title">
          <h2>Mechanics &amp; Garage</h2>
          <p>Manage mechanic bookings and the public mechanics directory</p>
        </div>
        <button type="button" className="btn-primary" onClick={addNewMechanic}>
          + Add mechanic
        </button>
      </div>

      <div className="dashboard-filters" role="tablist" aria-label="Mechanics sections">
        <button
          type="button"
          role="tab"
          aria-selected={view === "bookings"}
          className={`filter-btn${view === "bookings" ? " active" : ""}`}
          onClick={() => setView("bookings")}
        >
          Bookings ({bookings.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "mechanics"}
          className={`filter-btn${view === "mechanics" ? " active" : ""}`}
          onClick={() => setView("mechanics")}
        >
          Mechanics ({mechanics.length})
        </button>
      </div>

      {msg && (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginBottom: "1rem", marginTop: 0 }}
        >
          {msg}
        </p>
      )}

      {view === "bookings" ? (
        <>
          <div className="dashboard-stats">
            <div className="stat-card">
              <div className="stat-value">{stats.pending}</div>
              <div className="stat-title">Awaiting confirmation</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{stats.inProgress}</div>
              <div className="stat-title">Confirmed / in progress</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{stats.completed}</div>
              <div className="stat-title">Completed</div>
            </div>
          </div>

          {reportFor && (
            <div className="cars-edit-drawer">
              <div className="cars-edit-drawer__header">
                <h3>Repair report — {reportFor.vehicle}</h3>
                <button
                  type="button"
                  className="dashboard-logout"
                  onClick={() => setReportFor(null)}
                >
                  Cancel
                </button>
              </div>
              <p
                style={{
                  color: "#888",
                  fontSize: "0.82rem",
                  margin: "0 0 0.75rem",
                  maxWidth: 720,
                }}
              >
                {reportFor.customerName} · {reportFor.serviceType}. Completing the
                job requires a post-repair inspection that meets the Ignite RV
                standard (at least {INSPECTION_STANDARD.minScore}/100 and every
                critical check passing).
              </p>
              <form
                ref={reportFormRef}
                className="cars-edit-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitReport(false);
                }}
              >
                <div className="cars-edit-grid">
                  <label className="cars-edit-field cars-edit-field--full">
                    <span>Work carried out</span>
                    <textarea
                      name="summary"
                      rows={2}
                      defaultValue={reportFor.repairReport?.summary ?? ""}
                      placeholder="e.g. Replaced front brake pads and discs, bled brake fluid"
                      required
                      minLength={3}
                    />
                  </label>
                  <label className="cars-edit-field">
                    <span>Parts replaced (optional)</span>
                    <input
                      name="parts"
                      defaultValue={reportFor.repairReport?.parts ?? ""}
                      placeholder="e.g. Front pads, discs, brake fluid"
                    />
                  </label>
                  <label className="cars-edit-field">
                    <span>Total cost (UGX, optional)</span>
                    <input
                      name="cost"
                      type="number"
                      min={0}
                      step={5000}
                      defaultValue={reportFor.repairReport?.cost ?? ""}
                    />
                  </label>
                  <InspectionFields
                    key={`${reportFor.id}-${reportFor.repairReport?.completedAt ?? "new"}`}
                    inspection={reportFor.repairReport?.inspection}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: "0.75rem",
                    marginTop: "1rem",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={busy === reportFor.id}
                  >
                    {busy === reportFor.id ? "Saving…" : "Save repair report"}
                  </button>
                  {reportFor.status !== "completed" &&
                    reportFor.status !== "cancelled" && (
                      <button
                        type="button"
                        className="upload-btn upload-btn--ok"
                        disabled={busy === reportFor.id}
                        onClick={() => submitReport(true)}
                      >
                        Save &amp; complete booking
                      </button>
                    )}
                  <button
                    type="button"
                    className="dashboard-logout"
                    onClick={() => setReportFor(null)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="dashboard-table-wrap">
            {bookings.length === 0 ? (
              <p className="dashboard-empty">
                No mechanic bookings yet. Requests from the /mechanics page
                appear here.
              </p>
            ) : (
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Requested</th>
                    <th>Customer</th>
                    <th>Vehicle &amp; service</th>
                    <th>Preferred slot</th>
                    <th>Mechanic</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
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
                          <a href={`tel:${b.phone.replace(/\s/g, "")}`}>{b.phone}</a>
                          {b.email ? ` · ${b.email}` : ""}
                        </div>
                      </td>
                      <td>
                        <strong>{b.vehicle}</strong>
                        <div style={{ color: "#888", fontSize: "0.8rem" }}>
                          {b.serviceType}
                        </div>
                        {b.notes && (
                          <div style={{ color: "#777", fontSize: "0.78rem" }}>
                            Note: {b.notes}
                          </div>
                        )}
                      </td>
                      <td>
                        {b.preferredDate}
                        <div style={{ color: "#888", fontSize: "0.8rem" }}>
                          {b.preferredTime} · {serviceLocationLabels[b.serviceLocation]}
                        </div>
                      </td>
                      <td>
                        {b.mechanicName ?? "Any available"}
                        {b.repairReport && (
                          <div style={{ marginTop: "0.35rem", fontSize: "0.76rem" }}>
                            <button
                              type="button"
                              className="service-link"
                              style={{
                                background: "none",
                                border: "none",
                                padding: 0,
                                cursor: "pointer",
                                fontSize: "0.76rem",
                              }}
                              onClick={() => {
                                setMsg("");
                                setReportFor(b);
                              }}
                            >
                              Repair report
                            </button>
                            {b.repairReport.inspection && (
                              <div
                                style={{
                                  color: evaluateInspection(b.repairReport.inspection)
                                    .ok
                                    ? "#7ee2a0"
                                    : "#f0b429",
                                }}
                              >
                                {evaluateInspection(b.repairReport.inspection).score}
                                /100 ·{" "}
                                {evaluateInspection(b.repairReport.inspection).ok
                                  ? "meets standard"
                                  : "below standard"}
                              </div>
                            )}
                          </div>
                        )}
                        {!b.repairReport &&
                          b.status !== "completed" &&
                          b.status !== "cancelled" && (
                            <div style={{ marginTop: "0.35rem" }}>
                              <button
                                type="button"
                                className="service-link"
                                style={{
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  cursor: "pointer",
                                  fontSize: "0.76rem",
                                }}
                                onClick={() => {
                                  setMsg("");
                                  setReportFor(b);
                                }}
                              >
                                + Repair report
                              </button>
                            </div>
                          )}
                      </td>
                      <td>
                        <span className={`badge badge--${b.status}`}>
                          {mechanicBookingStatusLabels[b.status]}
                        </span>
                        <div style={{ marginTop: "0.4rem" }}>
                          {busy === b.id ? (
                            <span style={{ color: "#888", fontSize: "0.78rem" }}>
                              Saving…
                            </span>
                          ) : (
                            <select
                              className="status-select"
                              value={b.status}
                              aria-label={`Update status for ${b.customerName}`}
                              onChange={(e) =>
                                updateBookingStatus(
                                  b.id,
                                  e.target.value as MechanicBookingStatus,
                                )
                              }
                            >
                              {BOOKING_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {mechanicBookingStatusLabels[s]}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        <>
          {editing && (
            <div className="cars-edit-drawer">
              <div className="cars-edit-drawer__header">
                <h3>{editing.name ? `Editing: ${editing.name}` : "New mechanic"}</h3>
                <button
                  type="button"
                  className="dashboard-logout"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </button>
              </div>
              <form onSubmit={saveMechanic} className="cars-edit-form">
                <div className="cars-edit-grid">
                  <label className="cars-edit-field">
                    <span>Mechanic name</span>
                    <input name="name" defaultValue={editing.name ?? ""} placeholder="e.g. Patrick Ssemakula" required minLength={2} />
                  </label>
                  <label className="cars-edit-field">
                    <span>Garage</span>
                    <input name="garage" defaultValue={editing.garage ?? ""} placeholder="e.g. Ssemakula Auto Works" required minLength={2} />
                  </label>
                  <label className="cars-edit-field">
                    <span>Specialty</span>
                    <input name="specialty" defaultValue={editing.specialty ?? ""} placeholder="e.g. Toyota & Subaru specialists" required minLength={2} />
                  </label>
                  <label className="cars-edit-field cars-edit-field--full">
                    <span>About (shown on the mechanic profile)</span>
                    <textarea
                      name="bio"
                      rows={2}
                      defaultValue={editing.bio ?? ""}
                      maxLength={600}
                      placeholder="Short description of the garage, what it handles and how it works."
                    />
                  </label>
                  <label className="cars-edit-field">
                    <span>Location</span>
                    <input name="location" defaultValue={editing.location ?? ""} placeholder="e.g. Nakawa Industrial Area" required minLength={2} />
                  </label>
                  <label className="cars-edit-field">
                    <span>Phone (optional)</span>
                    <input name="phone" defaultValue={editing.phone ?? ""} placeholder="+256 7XX XXX XXX" />
                  </label>
                  <label className="cars-edit-field">
                    <span>From-price (UGX)</span>
                    <input name="priceFrom" type="number" min={1} defaultValue={editing.priceFrom || undefined} required />
                  </label>
                  <label className="cars-edit-field">
                    <span>Rating (0 – 5)</span>
                    <input name="rating" type="number" step="0.1" min={0} max={5} defaultValue={editing.rating ?? 4.5} />
                  </label>
                  <label className="cars-edit-field">
                    <span>Reviews count</span>
                    <input name="reviews" type="number" min={0} defaultValue={editing.reviews ?? 0} />
                  </label>
                  <label className="cars-edit-field">
                    <span>Jobs completed</span>
                    <input name="jobsDone" type="number" min={0} defaultValue={editing.jobsDone ?? 0} />
                  </label>
                  <label className="cars-edit-field">
                    <span>Accepting bookings?</span>
                    <select name="available" defaultValue={editing.available === false ? "false" : "true"}>
                      <option value="true">Yes — available</option>
                      <option value="false">No — unavailable</option>
                    </select>
                  </label>
                  <label className="cars-edit-field">
                    <span>Featured / top rated?</span>
                    <select name="featured" defaultValue={editing.featured ? "true" : "false"}>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  </label>
                  <div className="cars-edit-field cars-edit-field--full">
                    <span>Services offered</span>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem 0.9rem" }}>
                      {mechanicServiceTypes.map((s) => (
                        <label
                          key={s}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.35rem",
                            fontSize: "0.82rem",
                            color: "#bbb",
                            textTransform: "none",
                            letterSpacing: 0,
                            fontWeight: 400,
                          }}
                        >
                          <input
                            type="checkbox"
                            name="services"
                            value={s}
                            defaultChecked={(editing.services ?? []).includes(s)}
                            style={{ width: 15, height: 15, accentColor: "#e8440a" }}
                          />
                          {s}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
                  <button type="submit" className="btn-primary" disabled={saving}>
                    {saving ? "Saving…" : "Save mechanic"}
                  </button>
                  <button type="button" className="dashboard-logout" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}
          {mechanics.length === 0 ? (
            <p className="dashboard-empty">
              No mechanics yet — add one to populate the public /mechanics page.
            </p>
          ) : (
            <div className="mech-grid">
              {mechanics.map((m) => (
                <article
                  key={m.id}
                  className={`mech-card${m.available === false ? " mech-card--unavailable" : ""}`}
                >
                  <div className="mech-card__head">
                    <div className="mech-avatar" aria-hidden>
                      {m.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0]?.toUpperCase() ?? "")
                        .join("")}
                    </div>
                    <div className="mech-card__id">
                      <h3 className="mech-name">{m.name}</h3>
                      <p className="mech-garage">{m.garage}</p>
                    </div>
                  </div>
                  <div className="mech-rating">
                    <span className="mech-stars" aria-hidden>
                      {"★".repeat(Math.max(0, Math.round(m.rating)))}
                    </span>
                    <strong>{m.rating.toFixed(1)}</strong>
                    <span>({m.reviews} reviews)</span>
                  </div>
                  <p className="mech-specialty">{m.specialty}</p>
                  <p className="mech-location">Serves {m.location}</p>
                  <div className="mech-card__footer">
                    <div>
                      <span className="mech-price-label">From</span>
                      <strong className="mech-price">{formatUGX(m.priceFrom)}</strong>
                    </div>
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="upload-btn"
                        onClick={() => {
                          setEditing(m);
                          setMsg("");
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="upload-btn upload-btn--danger"
                        disabled={busy === m.id}
                        onClick={() => removeMechanic(m.id, m.name)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
