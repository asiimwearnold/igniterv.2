"use client";

import { useEffect, useState } from "react";

type Standing = {
  entry: { id: string; name: string; phone: string; joinedAt: string };
  score: number;
};
type Competition = {
  id: string;
  title: string;
  description: string;
  prize: string;
  endsAt: string;
  entrants: number;
  leaderboard: Standing[];
};

export default function CompetitionsPanel() {
  const [comps, setComps] = useState<Competition[]>([]);

  useEffect(() => {
    fetch("/api/dashboard/competitions")
      .then((res) => (res.ok ? res.json() : { competitions: [] }))
      .then((d) => setComps(d.competitions ?? []))
      .catch(() => {});
  }, []);

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Competitions</h2>
        <p>Student challenges and their leaderboards.</p>
      </div>

      {comps.length === 0 ? (
        <p className="dashboard-empty">No competitions defined.</p>
      ) : (
        comps.map((c) => (
          <div key={c.id} style={{ marginBottom: "1.5rem" }}>
            <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.05rem" }}>
              {c.title}{" "}
              <span style={{ color: "#888", fontSize: "0.8rem", fontWeight: 400 }}>
                {c.prize} · {c.entrants} entrant{c.entrants === 1 ? "" : "s"}
              </span>
            </h3>
            <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Student</th>
                    <th>Steps</th>
                  </tr>
                </thead>
                <tbody>
                  {c.leaderboard.map((s, i) => (
                    <tr key={s.entry.id}>
                      <td>{i + 1}</td>
                      <td>{s.entry.name}</td>
                      <td>{s.score}</td>
                    </tr>
                  ))}
                  {c.leaderboard.length === 0 && (
                    <tr>
                      <td colSpan={3} style={{ color: "#888" }}>
                        No entrants yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
    </>
  );
}
