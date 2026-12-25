"use client";

import PhoneContact from "./PhoneContact";
import LeadDetailDrawer from "./LeadDetailDrawer";
import { useCallback, useEffect, useState } from "react";
import { IconPhone } from "@tabler/icons-react";
import { useCall } from "@/components/call/CallProvider";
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
type ViewFilter = "all" | "students" | "sales" | "fleet" | "new" | "called";

type EnrichedSubmission = Submission & {
  account?: {
    name?: string;
    customerId?: string;
    purposes?: string[];
    providerKind?: string;
    providerStatus?: string;
    providerId?: string;
  } | null;
  requestStatus?: string;
};

const PARTNER_LABELS: Record<string, string> = {
  mechanic: "Mechanic partner",
  equipment_reseller: "Reseller partner",
  driving_instructor: "Instructor partner",
};

const HIDDEN_META = new Set([
  "sellRequestId",
  "hostApplicationId",
  "providerId",
  "orderId",
  "bookingId",
  "mechanicBookingId",
  "licenseId",
  "test",
  "lastNote",
]);

function accountBadge(s: EnrichedSubmission): { label: string; cls: string } {
  const a = s.account;
  if (a?.providerKind) {
    return {
      label: PARTNER_LABELS[a.providerKind] ?? "Partner",
      cls: "badge badge--partner",
    };
  }
  const purposes = a?.purposes ?? [];
  if (purposes.includes("driving_school") || purposes.includes("license")) {
    return { label: "Student", cls: "badge badge--student" };
  }
  if (a?.name) return { label: "Customer", cls: "badge badge--contacted" };
  return { label: roleLabels[s.role], cls: "badge badge--contacted" };
}

function leadGroup(s: EnrichedSubmission): "students" | "sales" | "fleet" {
  const purposes = s.account?.purposes ?? [];
  if (purposes.includes("driving_school") || purposes.includes("license")) {
    return "students";
  }
  if (purposes.includes("host")) return "fleet";
  if (
    purposes.some((p) =>
      ["buy_car", "buy_parts", "rent", "sell", "mechanic_service"].includes(p),
    )
  ) {
    return "sales";
  }
  if (s.role === "student") return "students";
  if (s.role === "fleet_client" || s.role === "corporate") return "fleet";
  return "sales";
}

function visibleMeta(s: EnrichedSubmission): [string, string][] {
  return s.metadata
    ? Object.entries(s.metadata).filter(([k]) => !HIDDEN_META.has(k))
    : [];
}

function summaryLine(s: EnrichedSubmission): string | null {
  const meta = visibleMeta(s);
  if (!meta.length) return null;
  return meta
    .slice(0, 2)
    .map(([k, v]) => `${k}: ${v}`)
    .join(" · ");
}

function hasMore(s: EnrichedSubmission): boolean {
  return visibleMeta(s).length > 2 || (s.message ? s.message.length > 80 : false);
}

export default function LeadsPanel() {
  const agent = useAgent();
  const [stats, setStats] = useState<Stats | null>(null);
  const [submissions, setSubmissions] = useState<EnrichedSubmission[]>([]);
  const [view, setView] = useState<ViewFilter>("all");
  const [typeFilter, setTypeFilter] = useState("");
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [selected, setSelected] = useState<EnrichedSubmission | null>(null);

  const isAdmin = agent?.role === "admin";
  const myId = agent?.id ?? "";
  const { phase, callClient } = useCall();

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
    if (view === "students") return leadGroup(s) === "students";
    if (view === "sales") return leadGroup(s) === "sales";
    if (view === "fleet") return leadGroup(s) === "fleet";
    if (view === "new") return s.status === "new";
    if (view === "called") return (s.callCount ?? 0) > 0;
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
        {(["all", "new", "called", "students", "sales", "fleet"] as const).map((v) => (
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

      {selected && (
        <LeadDetailDrawer
          lead={selected}
          onClose={() => setSelected(null)}
          onChanged={load}
        />
      )}

      <div className="dashboard-table-wrap">
        {filtered.length === 0 ? (
          <p className="dashboard-empty">No submissions match this filter.</p>
        ) : (
          <table className="dashboard-table dashboard-table--compact">
            <thead>
              <tr>
                <th>Date</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Contacted</th>
                <th>Request</th>
                <th>Details</th>
                {isAdmin ? <th>Assign / status</th> : <th>Status</th>}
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
                  <td>
                    {s.lastContactedAt ? (
                      <div className="lead-contacted">
                        {new Date(s.lastContactedAt).toLocaleDateString("en-UG", {
                          day: "numeric",
                          month: "short",
                        })}
                        {" · "}
                        {s.callCount ?? 0}×
                      </div>
                    ) : (
                      <span style={{ color: "#666", fontSize: "0.78rem" }}>—</span>
                    )}
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{submissionTypeLabels[s.type]}</div>
                    <div style={{ marginTop: "0.2rem" }}>
                      <span className={accountBadge(s).cls}>{accountBadge(s).label}</span>
                    </div>
                    {s.requestStatus && (
                      <div className="lead-request-status">{s.requestStatus}</div>
                    )}
                  </td>
                  <td className="lead-details">
                    {s.message && (
                      <div className="lead-details__msg" title={s.message}>
                        {s.message}
                      </div>
                    )}
                    {summaryLine(s) && (
                      <div className="lead-details__meta">{summaryLine(s)}</div>
                    )}
                    {hasMore(s) && (
                      <details className="lead-more">
                        <summary>More</summary>
                        <div className="lead-more__body">
                          {s.message && <div>{s.message}</div>}
                          {visibleMeta(s).map(([k, v]) => (
                            <div key={k}>{k}: {v}</div>
                          ))}
                        </div>
                      </details>
                    )}
                  </td>
                  <td>
                    <div className="lead-manage">
                      <button
                        type="button"
                        className="btn-outline"
                        onClick={() => setSelected(s)}
                        style={{ fontSize: "0.78rem", padding: "0.35rem 0.7rem" }}
                      >
                        Details
                      </button>
                      {s.account?.customerId && (
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={phase.kind !== "idle"}
                          onClick={() => callClient(s.account!.customerId!, s.id)}
                          style={{
                            gap: "0.3rem",
                            fontSize: "0.78rem",
                            padding: "0.35rem 0.7rem",
                            opacity: phase.kind === "idle" ? 1 : 0.5,
                          }}
                        >
                          <IconPhone size={14} aria-hidden /> Call
                        </button>
                      )}
                      {isAdmin &&
                        (assigning === s.id ? (
                          <span style={{ color: "#888", fontSize: "0.8rem" }}>Saving…</span>
                        ) : (
                          <select
                            className="status-select"
                            value={s.assignedAgentId ?? ""}
                            onChange={(e) =>
                              assignAgent(s.id, e.target.value || null)
                            }
                            aria-label="Assign agent"
                          >
                            <option value="">Unassigned</option>
                            {agents.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name}
                              </option>
                            ))}
                          </select>
                        ))}
                      <select
                        className="status-select"
                        value={s.status}
                        onChange={(e) =>
                          updateStatus(s.id, e.target.value as SubmissionStatus)
                        }
                        aria-label="Status"
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="qualified">Qualified</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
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
