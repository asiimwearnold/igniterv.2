"use client";

import { useEffect, useState } from "react";
import type { CallLogEntry } from "@/lib/calls-store";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

const STATUS_LABELS: Record<string, string> = {
  ringing: "Ringing",
  accepted: "Accepted",
  declined: "Declined",
  ended: "Ended",
  missed: "Missed",
  failed: "Failed",
};

function fmt(n: number): string {
  return new Date(n).toLocaleString("en-UG", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function CallLogPanel() {
  const [calls, setCalls] = useState<CallLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/calls/log")
      .then((r) => {
        if (!r.ok) throw new Error("Could not load the call log.");
        return r.json() as Promise<CallLogEntry[]>;
      })
      .then((d) => {
        if (active) {
          setCalls(Array.isArray(d) ? d : []);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load the call log.");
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
      <PageHead
        title="Call log"
        sub="Outbound staff calls: which agent called which customer or lead, and the outcome"
      />

      <Panel title="Calls" meta={loading ? "Loading…" : `${calls.length} logged`}>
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
        ) : calls.length === 0 ? (
          <ListState kind="empty" message="No calls logged yet." />
        ) : (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table dashboard-table--compact">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Agent</th>
                  <th>Customer</th>
                  <th>Lead</th>
                  <th>Status</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {calls.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <span className="dash-cell__sub">{fmt(c.createdAt)}</span>
                    </td>
                    <td>{c.caller.name}</td>
                    <td>{c.callee.name}</td>
                    <td>
                      {c.submissionId ? (
                        <span className="dash-ref">{c.submissionId.slice(0, 8)}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{STATUS_LABELS[c.status] ?? c.status}</td>
                    <td className="dash-num">
                      {c.durationSec
                        ? `${Math.floor(c.durationSec / 60)}m ${c.durationSec % 60}s`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
