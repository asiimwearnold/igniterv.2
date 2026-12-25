"use client";

import { useEffect, useState } from "react";
import type { CallLogEntry } from "@/lib/calls-store";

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

  useEffect(() => {
    fetch("/api/dashboard/calls/log")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => {
        setCalls(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Call log</h2>
        <p>Outbound staff calls — which agent called which customer/lead and the outcome.</p>
      </div>

      <div className="dashboard-table-wrap">
        {loading ? (
          <p className="dashboard-empty">Loading…</p>
        ) : calls.length === 0 ? (
          <p className="dashboard-empty">No calls logged yet.</p>
        ) : (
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
                  <td>{fmt(c.createdAt)}</td>
                  <td>{c.caller.name}</td>
                  <td>{c.callee.name}</td>
                  <td>
                    {c.submissionId ? (
                      <code style={{ fontSize: "0.75rem" }}>{c.submissionId.slice(0, 8)}</code>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{STATUS_LABELS[c.status] ?? c.status}</td>
                  <td>
                    {c.durationSec
                      ? `${Math.floor(c.durationSec / 60)}m ${c.durationSec % 60}s`
                      : "—"}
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
