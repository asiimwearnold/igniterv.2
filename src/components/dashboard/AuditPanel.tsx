"use client";

import { useEffect, useState } from "react";
import type { AuditEntry } from "@/lib/types";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/audit")
      .then((r) => {
        if (!r.ok) throw new Error("Could not load the audit trail.");
        return r.json() as Promise<AuditEntry[]>;
      })
      .then((d) => {
        if (active) {
          setEntries(Array.isArray(d) ? d : []);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load the audit trail.");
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
      <PageHead title="Audit" sub="Every staff action on the platform, most recent first" />

      <Panel title="Audit trail" meta={loading ? "Loading…" : `${entries.length} entries`}>
        {loading ? (
          <ListState kind="loading" rows={6} />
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
        ) : entries.length === 0 ? (
          <ListState kind="empty" message="No audit entries yet." />
        ) : (
          <div className="dashboard-table-wrap">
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
                    <td>
                      <span className="dash-cell__sub">{fmt(e.at)}</span>
                    </td>
                    <td>{e.agentName}</td>
                    <td>{e.action}</td>
                    <td>
                      <span className="dash-cell__main">
                        {e.entity}
                      </span>
                      <span className="dash-ref">{e.entityId.slice(0, 8)}</span>
                    </td>
                    <td>
                      <span
                        className="dash-cell__sub dash-trunc"
                        style={{ maxWidth: "48ch" }}
                        title={
                          e.meta
                            ? Object.entries(e.meta)
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(" · ")
                            : "—"
                        }
                      >
                        {e.meta
                          ? Object.entries(e.meta)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(" · ")
                          : "—"}
                      </span>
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
