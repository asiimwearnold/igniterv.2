"use client";

import { useEffect, useState } from "react";
import { IconCheck, IconPhone, IconX } from "@tabler/icons-react";
import {
  mechanicBookingStatusLabels,
  type MechanicBookingStatus,
} from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import { useCall } from "../call/CallProvider";

type Request = {
  id: string;
  reference: string;
  customerName: string;
  phone: string;
  vehicle: string;
  serviceType: string;
  preferredDate: string;
  preferredTime: string;
  serviceLocationLabel: string;
  notes?: string;
  status: string;
  quotedPrice?: number;
  partnerNote?: string;
  createdAt: string;
};

/** Mechanic's booking-request inbox: accept or decline customer requests. */
export default function MechanicRequests() {
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [acting, setActing] = useState<string | null>(null);
  const [canCall, setCanCall] = useState(false);
  const { callCustomer } = useCall();

  async function fetchRequests() {
    const res = await fetch("/api/partner/bookings");
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof json.error === "string" ? json.error : "Could not load requests.",
      );
    }
    setRequests(Array.isArray(json.bookings) ? json.bookings : []);
    setCanCall(Boolean(json.canCallCustomer));
  }

  useEffect(() => {
    let active = true;
    fetch("/api/partner/bookings")
      .then((res) => res.json().catch(() => ({})))
      .then((json) => {
        if (!active) return;
        if (json && typeof json.error === "string") setError(json.error);
        else {
          setRequests(Array.isArray(json.bookings) ? json.bookings : []);
          setCanCall(Boolean(json.canCallCustomer));
        }
      })
      .catch(() => {
        if (active) setError("Could not load requests.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function respond(id: string, action: "confirm" | "decline") {
    setActing(id);
    setError("");
    try {
      const res = await fetch(`/api/partner/bookings/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof json.error === "string" ? json.error : "Could not update the request.",
        );
      }
      await fetchRequests();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the request.");
    } finally {
      setActing(null);
    }
  }

  if (loading) {
    return <p className="mp-empty">Loading your booking requests…</p>;
  }

  return (
    <section className="partner-requests">
      <div className="mech-block__head">
        <h2>Booking requests</h2>
        <p>
          New customer requests land here — confirm the price and time, or
          decline. We also email you when a request comes in.
        </p>
      </div>

      {error && (
        <p className="sell-form-error" role="alert">
          {error}
        </p>
      )}

      {requests.length === 0 ? (
        <div className="mp-empty">
          <p>No booking requests yet.</p>
          <p className="sell-note">
            When a customer requests your service it appears here, and we email
            the details to your partner account.
          </p>
        </div>
      ) : (
        <ul className="req-list">
          {requests.map((r) => {
            return (
              <li key={r.id} className={`req-card req-card--${r.status}`}>
                <div className="req-card__head">
                  <span className={`badge badge--${r.status}`}>
                    {mechanicBookingStatusLabels[r.status as MechanicBookingStatus] ??
                      r.status}
                  </span>
                  <span className="req-card__ref">Ref {r.reference}</span>
                </div>
                <dl className="bk-summary__rows">
                  <div>
                    <dt>Customer</dt>
                    <dd>
                      {r.customerName} · {r.phone}
                    </dd>
                  </div>
                  <div>
                    <dt>Car</dt>
                    <dd>{r.vehicle}</dd>
                  </div>
                  <div>
                    <dt>Service</dt>
                    <dd>{r.serviceType}</dd>
                  </div>
                  <div>
                    <dt>When</dt>
                    <dd>
                      {r.preferredDate} · {r.preferredTime}
                    </dd>
                  </div>
                  <div>
                    <dt>Where</dt>
                    <dd>{r.serviceLocationLabel}</dd>
                  </div>
                  {r.notes && (
                    <div>
                      <dt>Notes</dt>
                      <dd>{r.notes}</dd>
                    </div>
                  )}
                  {r.quotedPrice && (
                    <div>
                      <dt>Your quote</dt>
                      <dd>{formatUGX(r.quotedPrice)}</dd>
                    </div>
                  )}
                  {r.partnerNote && (
                    <div>
                      <dt>Your note</dt>
                      <dd>{r.partnerNote}</dd>
                    </div>
                  )}
                </dl>
                {(r.status === "pending" ||
                  r.status === "confirmed" ||
                  r.status === "in_progress") && (
                  <div className="req-card__actions">
                    {canCall ? (
                      <button type="button" className="btn-outline" onClick={() => callCustomer(r.id)}>
                        <IconPhone size={16} aria-hidden /> Call
                      </button>
                    ) : (
                      <span className="sell-note" style={{ margin: 0 }}>
                        Jobs only — subscribe to call customers directly.
                      </span>
                    )}
                    {r.status === "pending" && (
                      <>
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={acting === r.id}
                          onClick={() => respond(r.id, "decline")}
                        >
                          <IconX size={16} aria-hidden /> Decline
                        </button>
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={acting === r.id}
                          onClick={() => respond(r.id, "confirm")}
                        >
                          <IconCheck size={16} aria-hidden />{" "}
                          {acting === r.id ? "Saving…" : "Accept"}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

