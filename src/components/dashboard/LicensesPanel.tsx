"use client";

import { useCallback, useEffect, useState } from "react";
import type { LicenseApplication, LicenseStage } from "@/lib/types";
import { licenseStageLabels } from "@/lib/types";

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

export default function LicensesPanel() {
  const [apps, setApps] = useState<LicenseApplication[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/licenses");
    if (res.ok) setApps(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/licenses")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: LicenseApplication[]) => {
        if (active) setApps(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function updateStage(id: string, stage: LicenseStage) {
    await fetch("/api/dashboard/licenses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, stage }),
    });
    load();
  }

  return (
    <>
      <div className="dashboard-page-title">
        <h2>License Applications</h2>
        <p>UNEB & URA pipeline — advance each applicant through stages</p>
      </div>
      <div className="license-admin-pipeline">
        {STAGES.filter((s) => s !== "rejected").map((s) => (
          <span key={s}>{licenseStageLabels[s]}</span>
        ))}
      </div>
      <div className="dashboard-table-wrap">
        {apps.length === 0 ? (
          <p className="dashboard-empty">No license applications yet.</p>
        ) : (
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
              {apps.map((app) => (
                <tr key={app.id}>
                  <td>
                    <strong>{app.name}</strong>
                    {app.nationalId && (
                      <div style={{ fontSize: "0.8rem", color: "#666" }}>
                        NIN: {app.nationalId}
                      </div>
                    )}
                  </td>
                  <td>{app.phone}</td>
                  <td style={{ textTransform: "capitalize" }}>{app.licenseType}</td>
                  <td>
                    <select
                      className="status-select"
                      value={app.stage}
                      onChange={(e) =>
                        updateStage(app.id, e.target.value as LicenseStage)
                      }
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>
                          {licenseStageLabels[s]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {new Date(app.updatedAt).toLocaleDateString("en-UG", {
                      day: "numeric",
                      month: "short",
                    })}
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
