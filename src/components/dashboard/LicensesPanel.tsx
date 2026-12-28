"use client";

import { useCallback, useEffect, useState } from "react";
import type { LicenseApplication, LicenseStage } from "@/lib/types";
import { licenseStageLabels } from "@/lib/types";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";
import PhoneContact from "./PhoneContact";

const STAGES: LicenseStage[] = [
  "submitted",
  "documents_review",
  "uneb_registered",
  "theory_passed",
  "practical_scheduled",
  "practical_passed",
  "ura_submitted",
  "license_issued",
  "rejected",
];

type Filter = "all" | "progress" | "issued" | "rejected";

function isTerminal(stage: LicenseStage): boolean {
  return stage === "license_issued" || stage === "rejected";
}

export default function LicensesPanel() {
  const [apps, setApps] = useState<LicenseApplication[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/licenses");
    if (res.ok) setApps(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/licenses")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load license applications.");
        return res.json() as Promise<LicenseApplication[]>;
      })
      .then((data) => {
        if (active) {
          setApps(Array.isArray(data) ? data : []);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) {
          setLoadError(e instanceof Error ? e.message : "Could not load license applications.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function updateStage(id: string, stage: LicenseStage) {
    await fetch("/api/dashboard/licenses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, stage }),
    });
    load();
  }

  const counts = {
    all: apps.length,
    progress: apps.filter((a) => !isTerminal(a.stage)).length,
    issued: apps.filter((a) => a.stage === "license_issued").length,
    rejected: apps.filter((a) => a.stage === "rejected").length,
  };
  const filtered = apps.filter((a) => {
    if (filter === "all") return true;
    if (filter === "progress") return !isTerminal(a.stage);
    if (filter === "issued") return a.stage === "license_issued";
    return a.stage === "rejected";
  });

  return (
    <>
      <PageHead
        title="Licenses"
        sub="UNEB & URA pipeline: advance each applicant through the licence stages"
      />

      <KpiStrip
        label="Filter license applications"
        items={[
          { key: "all", label: "All applicants", value: counts.all, active: filter === "all", onSelect: () => setFilter("all") },
          { key: "progress", label: "In progress", value: counts.progress, active: filter === "progress", onSelect: () => setFilter("progress") },
          { key: "issued", label: "Licence issued", value: counts.issued, active: filter === "issued", onSelect: () => setFilter("issued") },
          { key: "rejected", label: "Rejected", value: counts.rejected, active: filter === "rejected", onSelect: () => setFilter("rejected") },
        ]}
      />

      <Panel title="Applicants" meta={loading ? "Loading…" : `${filtered.length} shown`}>
        {loading ? (
          <ListState kind="loading" rows={4} />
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
        ) : filtered.length === 0 ? (
          <ListState
            kind="empty"
            message={apps.length === 0 ? "No license applications yet." : "No applicants match this filter."}
            action={
              filter !== "all" ? (
                <button type="button" className="dash-linkbtn" onClick={() => setFilter("all")}>
                  Clear filter
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Applicant</th>
                  <th>Phone</th>
                  <th>Type</th>
                  <th>Stage</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((app) => (
                  <tr key={app.id}>
                    <td>
                      <div className="dash-cell">
                        <span className="dash-cell__main dash-trunc" title={app.name}>
                          {app.name}
                        </span>
                        {app.nationalId && (
                          <span className="dash-cell__sub">NIN: {app.nationalId}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <PhoneContact phone={app.phone} name={app.name} />
                    </td>
                    <td style={{ textTransform: "capitalize" }}>{app.licenseType}</td>
                    <td>
                      <select
                        className="status-select"
                        value={app.stage}
                        aria-label={`Stage for ${app.name}`}
                        onChange={(e) => updateStage(app.id, e.target.value as LicenseStage)}
                      >
                        {STAGES.map((s) => (
                          <option key={s} value={s}>
                            {licenseStageLabels[s]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span className="dash-cell__sub">
                        {new Date(app.updatedAt).toLocaleDateString("en-UG", {
                          day: "numeric",
                          month: "short",
                        })}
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

