"use client";

import { useEffect, useRef, useState } from "react";
import { formatUGX } from "@/lib/pricing";

type TrackPoint = { lat: number; lng: number };

type TripView = {
  active: boolean;
  simulated: boolean;
  startedAt?: string;
  endedAt?: string;
  live: { speedKph?: number; lat: number; lng: number; at: string } | null;
  track: TrackPoint[];
  summary: {
    distanceKm: number;
    maxSpeedKph: number;
    avgSpeedKph: number;
    durationS: number;
  };
  cost: { base: number; total: number; lines: { label: string; amount: number }[] };
};

function fmtDuration(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** Normalise a lat/lng track into an SVG polyline (no map dependency). */
function TrackPath({ track }: { track: TrackPoint[] }) {
  if (track.length < 2) {
    return (
      <div style={{ color: "#888", fontSize: "0.8rem", padding: "0.5rem 0" }}>
        No track yet.
      </div>
    );
  }
  const lats = track.map((p) => p.lat);
  const lngs = track.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const W = 300;
  const H = 72;
  const PAD = 6;
  const latR = maxLat - minLat || 0.0001;
  const lngR = maxLng - minLng || 0.0001;
  const x = (lng: number) => PAD + ((lng - minLng) / lngR) * (W - 2 * PAD);
  const y = (lat: number) => H - PAD - ((lat - minLat) / latR) * (H - 2 * PAD);
  const points = track
    .map((p) => `${x(p.lng).toFixed(1)},${y(p.lat).toFixed(1)}`)
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: "100%", height: "auto", display: "block", margin: "0.5rem 0" }}
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke="#e8440a"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Live trip + end-of-trip cost, polled while the trip is active. */
export default function TripCard({ bookingId }: { bookingId: string }) {
  const [view, setView] = useState<TripView | null>(null);
  const [error, setError] = useState("");
  const activeRef = useRef(true);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    async function poll() {
      try {
        const res = await fetch(`/api/account/bookings/${bookingId}/trip`, {
          cache: "no-store",
        });
        if (cancelled) return;
        if (!res.ok) {
          setError("Could not load your trip.");
          return;
        }
        const json = await res.json();
        if (json.trip) {
          setView(json.trip);
          activeRef.current = json.trip.active;
        }
      } catch {
        /* keep last good state */
      }
      if (!cancelled && activeRef.current) timer = setTimeout(poll, 10000);
    }
    poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [bookingId]);

  if (error) {
    return (
      <p style={{ color: "#888", fontSize: "0.85rem", padding: "0.5rem 0" }}>{error}</p>
    );
  }
  if (!view) {
    return (
      <div style={{ color: "#888", fontSize: "0.85rem", padding: "0.5rem 0" }}>
        Loading trip…
      </div>
    );
  }

  const speed = view.live?.speedKph ?? view.summary.avgSpeedKph;
  const mapsHref = view.live
    ? `https://maps.google.com/?q=${view.live.lat},${view.live.lng}`
    : null;

  return (
    <div
      style={{
        marginTop: "0.6rem",
        padding: "0.8rem",
        background: "#141414",
        border: "1px solid #2a2a2a",
        borderRadius: "10px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.5rem",
        }}
      >
        <strong>{view.active ? "Live trip" : "Trip summary"}</strong>
        <span
          style={{
            fontSize: "0.72rem",
            padding: "0.15rem 0.45rem",
            borderRadius: "999px",
            background: view.simulated ? "rgba(255,255,255,0.08)" : "rgba(232,68,10,0.15)",
            color: view.simulated ? "#aaa" : "#e8440a",
          }}
        >
          {view.simulated ? "Simulated" : "Live"}
        </span>
      </div>

      <TrackPath track={view.track} />

      <div
        style={{
          display: "flex",
          gap: "1.1rem",
          flexWrap: "wrap",
          fontSize: "0.85rem",
          color: "#ccc",
        }}
      >
        <div>
          <strong>{Math.round(speed)}</strong> km/h
        </div>
        <div>
          <strong>{view.summary.distanceKm}</strong> km
        </div>
        <div>
          <strong>{fmtDuration(view.summary.durationS)}</strong>
        </div>
        <div>
          max <strong>{view.summary.maxSpeedKph}</strong> km/h
        </div>
      </div>

      {mapsHref && (
        <div style={{ marginTop: "0.4rem" }}>
          <a
            href={mapsHref}
            target="_blank"
            rel="noreferrer"
            style={{ color: "#e8440a", fontSize: "0.8rem" }}
          >
            Open in Maps ↗
          </a>
        </div>
      )}

      <div
        style={{
          marginTop: "0.6rem",
          borderTop: "1px solid #2a2a2a",
          paddingTop: "0.5rem",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
          <span>{view.active ? "Est. total" : "Total"}</span>
          <span>{formatUGX(view.cost.total)}</span>
        </div>
        {view.cost.lines.map((l) => (
          <div
            key={l.label}
            style={{
              display: "flex",
              justifyContent: "space-between",
              color: "#888",
              fontSize: "0.8rem",
            }}
          >
            <span>{l.label}</span>
            <span>{formatUGX(l.amount)}</span>
          </div>
        ))}
      </div>

      {view.active && (
        <p style={{ color: "#888", fontSize: "0.75rem", marginTop: "0.4rem", marginBottom: 0 }}>
          Your position is shared while this trip is active.
        </p>
      )}
    </div>
  );
}
