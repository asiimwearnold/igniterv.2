"use client";

import { useEffect, useState } from "react";
import type { AuditEntry } from "@/lib/types";

function fmt(iso: string): string {
  return new Date(iso).toLocaleString("en-UG", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AuditPanel() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard/audit")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => {
        setEntries(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Audit trail</h2>
        <p>Every staff action on the platform, most recent first.</p>
      </div>

      <div className="dashboard-table-wrap">
        {loading ? (
          <p className="dashboard-empty">Loading…</p>
        ) : entries.length === 0 ? (
          <p className="dashboard-empty">No audit entries yet.</p>
        ) : (
          <table className="dashboard-table dashboard-table--compact">
            <thead>
              <tr>
                <th>Time</th>
                <th>Agent</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td>{fmt(e.at)}</td>
                  <td>{e.agentName}</td>
                  <td>{e.action}</td>
                  <td>
                    {e.entity} ·{" "}
                    <code style={{ fontSize: "0.75rem" }}>{e.entityId.slice(0, 8)}</code>
                  </td>
                  <td>
                    {e.meta
                      ? Object.entries(e.meta)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(" · ")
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
