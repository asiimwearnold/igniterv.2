"use client";

import { useEffect, useState } from "react";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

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
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/competitions")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load competitions.");
        return res.json() as Promise<{ competitions?: Competition[] }>;
      })
      .then((d) => {
        if (active) {
          setComps(Array.isArray(d.competitions) ? d.competitions : []);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load competitions.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <>
      <PageHead title="Competitions" sub="Student challenges and their leaderboards" />

      {loading ? (
        <Panel>
          <ListState kind="loading" rows={4} />
        </Panel>
      ) : loadError ? (
        <Panel>
          <ListState
            kind="error"
            message={loadError}
            onRetry={() => {
              setLoading(true);
              setLoadError(null);
              setReloadKey((k) => k + 1);
            }}
          />
        </Panel>
      ) : comps.length === 0 ? (
        <Panel>
          <ListState kind="empty" message="No competitions defined." />
        </Panel>
      ) : (
        <div style={{ display: "grid", gap: "0.9rem" }}>
          {comps.map((c) => (
            <Panel
              key={c.id}
              title={c.title}
              meta={`${c.prize} · ${c.entrants} entrant${c.entrants === 1 ? "" : "s"}`}
            >
              <div className="dashboard-table-wrap">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Student</th>
                      <th className="dash-num">Steps</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.leaderboard.map((s, i) => (
                      <tr key={s.entry.id}>
                        <td>{i + 1}</td>
                        <td>{s.entry.name}</td>
                        <td className="dash-num">{s.score}</td>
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
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}
