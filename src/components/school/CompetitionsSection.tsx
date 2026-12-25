"use client";

import { useEffect, useState } from "react";

type LeaderRow = { rank: number; name: string; score: number; me: boolean };
type Competition = {
  id: string;
  title: string;
  description: string;
  prize: string;
  endsAt: string;
  joined: boolean;
  entrants: number;
  rank: number | null;
  score: number;
  leaderboard: LeaderRow[];
};

function fmtEnds(iso: string) {
  return new Date(iso).toLocaleDateString("en-UG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Competitions the student can join, with a live leaderboard. */
export default function CompetitionsSection() {
  const [comps, setComps] = useState<Competition[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/account/competitions", { cache: "no-store" });
    if (res.ok) setComps((await res.json()).competitions);
  }
  useEffect(() => {
    fetch("/api/account/competitions", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (d) setComps(d.competitions);
      })
      .catch(() => {});
  }, []);

  async function join(id: string) {
    setBusy(id);
    await fetch(`/api/account/competitions/${id}/join`, { method: "POST" });
    setBusy(null);
    load();
  }

  if (!comps) return null;

  return (
    <section style={{ marginTop: "1.25rem" }}>
      <h4 className="school-section-title">Competitions</h4>
      {comps.map((c) => (
        <div
          key={c.id}
          style={{
            padding: "0.8rem",
            background: "#141414",
            border: "1px solid #2a2a2a",
            borderRadius: "12px",
            marginBottom: "0.6rem",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "0.6rem",
              flexWrap: "wrap",
            }}
          >
            <div>
              <strong>{c.title}</strong>
              <p style={{ color: "#888", fontSize: "0.8rem", margin: "0.2rem 0" }}>
                {c.description}
              </p>
              <p style={{ color: "#e8440a", fontSize: "0.8rem", margin: 0 }}>
                🏆 {c.prize} · ends {fmtEnds(c.endsAt)}
              </p>
            </div>
            <div style={{ textAlign: "right", fontSize: "0.8rem" }}>
              <div>{c.entrants} entrant{c.entrants === 1 ? "" : "s"}</div>
              {c.rank != null && (
                <div style={{ color: "#ccc" }}>
                  Your rank: <strong>#{c.rank}</strong> · {c.score} steps
                </div>
              )}
            </div>
          </div>

          <div style={{ marginTop: "0.5rem" }}>
            {c.leaderboard.slice(0, 3).map((r) => (
              <div
                key={r.rank}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "0.8rem",
                  color: r.me ? "#e8440a" : "#888",
                  padding: "0.15rem 0",
                }}
              >
                <span>
                  #{r.rank} {r.name}
                  {r.me ? " (you)" : ""}
                </span>
                <span>{r.score} steps</span>
              </div>
            ))}
            {c.leaderboard.length === 0 && (
              <div style={{ color: "#888", fontSize: "0.8rem" }}>No entrants yet.</div>
            )}
          </div>

          {!c.joined && (
            <button
              type="button"
              className="btn-outline"
              style={{ marginTop: "0.5rem" }}
              disabled={busy === c.id}
              onClick={() => join(c.id)}
            >
              {busy === c.id ? "Joining…" : "Join competition"}
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
