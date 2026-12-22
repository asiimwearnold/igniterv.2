"use client";

import PhoneContact from "./PhoneContact";
import { useCallback, useEffect, useState } from "react";
import type { Submission, SubmissionStatus } from "@/lib/types";
import { roleLabels, submissionTypeLabels } from "@/lib/types";
import { useAgent } from "@/context/AgentContext";

type Stats = {
  total: number;
  thisWeek: number;
  newLeads: number;
  students: number;
  salesProspects: number;
  fleetCorporate: number;
  licenseApplications: number;
  licensePending: number;
};

type AgentOption = { id: string; name: string };
type ViewFilter = "all" | "students" | "sales" | "fleet" | "new";

export default function LeadsPanel() {
  const agent = useAgent();
  const [stats, setStats] = useState<Stats | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [view, setView] = useState<ViewFilter>("all");
  const [typeFilter, setTypeFilter] = useState("");
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [assigning, setAssigning] = useState<string | null>(null);

  const isAdmin = agent?.role === "admin";
  const myId = agent?.id ?? "";

  const load = useCallback(async () => {
    const [statsRes, subsRes] = await Promise.all([
      fetch("/api/dashboard/stats"),
      fetch("/api/dashboard/submissions"),
    ]);
    if (statsRes.ok) setStats(await statsRes.json());
    if (subsRes.ok) setSubmissions(await subsRes.json());
  }, []);

  // Initial load — admins also load the agent list for assignment dropdown
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/dashboard/stats"),
      fetch("/api/dashboard/submissions"),
    ])
      .then(async ([statsRes, subsRes]) => {
        if (!active) return;
        if (statsRes.ok) setStats(await statsRes.json());
        if (subsRes.ok) setSubmissions(await subsRes.json());
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    fetch("/api/dashboard/agents")
      .then((r) => (r.ok ? r.json() : []))
      .then(setAgents);
  }, [isAdmin]);

  async function updateStatus(id: string, status: SubmissionStatus) {
    await fetch("/api/dashboard/submissions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
  }

  async function assignAgent(submissionId: string, agentId: string | null) {
    setAssigning(submissionId);
    await fetch("/api/dashboard/submissions/assign", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: submissionId, agentId }),
    });
    setAssigning(null);
    load();
  }

  const filtered = submissions.filter((s) => {
    if (view === "students") return s.role === "student";
    if (view === "sales")
      return s.role === "sales_prospect" || s.role === "customer";
    if (view === "fleet")
      return s.role === "fleet_client" || s.role === "corporate";
    if (view === "new") return s.status === "new";
    if (typeFilter) return s.type === typeFilter;
    return true;
  });

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Leads &amp; Inquiries</h2>
        <p>
          {isAdmin
            ? "All website submissions — assign and track every lead"
            : "Your assigned leads and unassigned inquiries"}
        </p>
      </div>

      {stats && (
        <div className="dashboard-stats">
          <div className="stat-card">
            <div className="stat-value">{stats.newLeads}</div>
            <div className="stat-title">Awaiting contact</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.thisWeek}</div>
            <div className="stat-title">This week</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.students}</div>
            <div className="stat-title">Students</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.licensePending}</div>
            <div className="stat-title">Licenses in progress</div>
          </div>
          {isAdmin && (
            <div className="stat-card">
              <div className="stat-value">{stats.total}</div>
              <div className="stat-title">Total all time</div>
            </div>
          )}
        </div>
      )}

      <div className="dashboard-filters">
        {(["all", "new", "students", "sales", "fleet"] as const).map((v) => (
          <button
            key={v}
            type="button"
            className={`filter-btn${view === v ? " active" : ""}`}
            onClick={() => {
              setView(v);
              setTypeFilter("");
            }}
          >
            {v === "all" ? "All" : v.charAt(0).toUpperCase() + v.slice(1)}
          </button>
        ))}
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setView("all");
          }}
        >
          <option value="">All types</option>
          {Object.entries(submissionTypeLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <div className="dashboard-table-wrap">
        {filtered.length === 0 ? (
          <p className="dashboard-empty">No submissions match this filter.</p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Type</th>
                <th>Role</th>
                <th>Details</th>
                {isAdmin && <th>Assigned to</th>}
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className={s.assignedAgentId === myId ? "row--mine" : ""}>
                  <td>
                    {new Date(s.createdAt).toLocaleDateString("en-UG", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td>
                    <strong>{s.name}</strong>
                    {s.email && (
                      <div style={{ color: "#666", fontSize: "0.8rem" }}>
                        {s.email}
                      </div>
                    )}
                  </td>
                  <td>
                    <PhoneContact phone={s.phone} name={s.name} />
                  </td>
                  <td>{submissionTypeLabels[s.type]}</td>
                  <td>
                    <span className="badge badge--contacted">
                      {roleLabels[s.role]}
                    </span>
                  </td>
                  <td style={{ maxWidth: 200 }}>
                    {s.message && <div>{s.message}</div>}
                    {s.metadata &&
                      Object.entries(s.metadata).map(([k, v]) => (
                        <div key={k} style={{ fontSize: "0.8rem", color: "#888" }}>
                          {k}: {v}
                        </div>
                      ))}
                  </td>
                  {isAdmin && (
                    <td>
                      {assigning === s.id ? (
                        <span style={{ color: "#888", fontSize: "0.8rem" }}>Saving…</span>
                      ) : (
                        <select
                          className="status-select"
                          value={s.assignedAgentId ?? ""}
                          onChange={(e) =>
                            assignAgent(s.id, e.target.value || null)
                          }
                        >
                          <option value="">Unassigned</option>
                          {agents.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                  )}
                  <td>
                    <select
                      className="status-select"
                      value={s.status}
                      onChange={(e) =>
                        updateStatus(s.id, e.target.value as SubmissionStatus)
                      }
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="qualified">Qualified</option>
                      <option value="closed">Closed</option>
                    </select>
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
