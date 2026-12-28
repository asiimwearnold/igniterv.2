"use client";

import PhoneContact from "./PhoneContact";
import LeadDetailDrawer from "./LeadDetailDrawer";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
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

const VIEWS: ViewFilter[] = ["all", "new", "called", "students", "sales", "fleet"];

function parseView(value: string | null): ViewFilter {
  return value && (VIEWS as string[]).includes(value) ? (value as ViewFilter) : "all";
}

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
  const searchParams = useSearchParams();
  const [stats, setStats] = useState<Stats | null>(null);
  const [submissions, setSubmissions] = useState<EnrichedSubmission[]>([]);
  const [view, setView] = useState<ViewFilter>(() => parseView(searchParams.get("view")));
  const [typeFilter, setTypeFilter] = useState("");
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [selected, setSelected] = useState<EnrichedSubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Deep link from the board: /dashboard/leads?open=<ticketId> opens that lead.
  const openId = searchParams.get("open");
  const [closedOpenId, setClosedOpenId] = useState<string | null>(null);
  const deepLinked =
    openId && openId !== closedOpenId ? submissions.find((s) => s.id === openId) ?? null : null;
  const activeLead = selected ?? deepLinked;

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

  // Initial load: admins also load the agent list for assignment dropdown
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/dashboard/stats"),
      fetch("/api/dashboard/submissions"),
    ])
      .then(async ([statsRes, subsRes]) => {
        if (!active) return;
        if (!statsRes.ok || !subsRes.ok) throw new Error("Could not load the requests.");
        setStats(await statsRes.json());
        setSubmissions(await subsRes.json());
        setLoadError(null);
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load the requests.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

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

  const called = submissions.filter((s) => (s.callCount ?? 0) > 0).length;
  const tiles: { key: string; label: string; value: number; view: ViewFilter }[] = [
    { key: "all", label: "All requests", value: stats?.total ?? submissions.length, view: "all" },
    { key: "new", label: "Awaiting contact", value: stats?.newLeads ?? 0, view: "new" },
    { key: "called", label: "Called", value: called, view: "called" },
    { key: "students", label: "Students", value: stats?.students ?? 0, view: "students" },
    { key: "sales", label: "Sales", value: stats?.salesProspects ?? 0, view: "sales" },
    { key: "fleet", label: "Fleet", value: stats?.fleetCorporate ?? 0, view: "fleet" },
  ];

  return (
    <>
      <PageHead
        title="Leads"
        sub={
          isAdmin
            ? "All website requests: assign and track every lead"
            : "Your assigned leads and unassigned inquiries"
        }
      />

      <KpiStrip
        label="Filter requests"
        items={tiles.map((t) => ({
          key: t.key,
          label: t.label,
          value: t.value,
          active: view === t.view,
          onSelect: () => {
            setView(t.view);
            setTypeFilter("");
          },
        }))}
      />

      {activeLead && (
        <LeadDetailDrawer
          lead={activeLead}
          onClose={() => {
            setSelected(null);
            setClosedOpenId(openId);
          }}
          onChanged={load}
        />
      )}

      <Panel
        title="Requests"
        meta={
          loading
            ? "Loading…"
            : `${filtered.length} shown${stats ? ` · ${stats.thisWeek} this week` : ""}`
        }
        actions={
          <select
            className="status-select"
            value={typeFilter}
            aria-label="Filter by request type"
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
        }
      >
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
        ) : filtered.length === 0 ? (
          <ListState
            kind="empty"
            message="No requests match this filter."
            action={
              <button
                type="button"
                className="dash-linkbtn"
                onClick={() => {
                  setView("all");
                  setTypeFilter("");
                }}
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table dashboard-table--compact">
            <thead>
              <tr>
                <th>Date</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Request</th>
                <th>Details</th>
                {isAdmin ? <th>Assign / status</th> : <th>Status</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr
                  key={s.id}
                  className={`lead-row${s.assignedAgentId === myId ? " row--mine" : ""}`}
                  tabIndex={0}
                  onClick={() => setSelected(s)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(s);
                    }
                  }}
                >
                  <td>
                    <div className="dash-cell">
                      <span className="dash-cell__main">
                        {new Date(s.createdAt).toLocaleDateString("en-UG", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {s.lastContactedAt ? (
                        <span className="lead-contacted">
                          Called{" "}
                          {new Date(s.lastContactedAt).toLocaleDateString("en-UG", {
                            day: "numeric",
                            month: "short",
                          })}
                          {" · "}
                          {s.callCount ?? 0}×
                        </span>
                      ) : (
                        <span className="dash-cell__sub">Not called yet</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <span className="dash-cell__main dash-trunc" title={s.name}>
                        {s.name}
                      </span>
                      {s.email && (
                        <span
                          className="dash-cell__sub dash-trunc dash-trunc--sm"
                          title={s.email}
                        >
                          {s.email}
                        </span>
                      )}
                    </div>
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <span className="phone-contact">
                      <PhoneContact phone={s.phone} name={s.name} />
                      {s.account?.customerId && (
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={phase.kind !== "idle"}
                          onClick={() => callClient(s.account!.customerId!, s.id)}
                          aria-label={`Call ${s.name} in app`}
                          title="Call in app"
                          style={{
                            gap: "0.3rem",
                            opacity: phase.kind === "idle" ? 1 : 0.5,
                          }}
                        >
                          <IconPhone size={14} aria-hidden />
                        </button>
                      )}
                    </span>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <span className="dash-cell__main">{submissionTypeLabels[s.type]}</span>
                      <div className="dash-line">
                        <span className={accountBadge(s).cls}>{accountBadge(s).label}</span>
                        {s.requestStatus && (
                          <span className="lead-request-status">{s.requestStatus}</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="lead-details">
                    <div className="dash-cell">
                      {s.message && (
                        <span className="lead-details__msg" title={s.message}>
                          {s.message}
                        </span>
                      )}
                      {summaryLine(s) && (
                        <span
                          className="dash-cell__sub dash-trunc"
                          title={summaryLine(s) ?? undefined}
                        >
                          {summaryLine(s)}
                        </span>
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
                    </div>
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="lead-manage">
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
          </div>
        )}
      </Panel>
    </>
  );
}
