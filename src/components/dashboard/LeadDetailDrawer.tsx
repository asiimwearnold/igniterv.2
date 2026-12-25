"use client";

import { useCallback, useEffect, useState } from "react";
import type { CallLogEntry } from "@/lib/calls-store";
import type { LeadActivity, Submission, SubmissionStatus } from "@/lib/types";
import { submissionTypeLabels } from "@/lib/types";

type LeadSummary = Submission & {
  account?: {
    name?: string;
    customerId?: string;
    purposes?: string[];
    providerKind?: string;
  } | null;
};

type Detail = {
  submission: Submission;
  calls: CallLogEntry[];
  agentNames: Record<string, string>;
};

const STATUS_LABELS: Record<SubmissionStatus, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  closed: "Closed",
};

const CALL_STATUS_LABELS: Record<string, string> = {
  ringing: "Ringing",
  accepted: "Accepted",
  declined: "Declined",
  ended: "Ended",
  missed: "Missed",
  failed: "Failed",
};

function fmt(ts: string | number | undefined): string {
  if (!ts) return "";
  return new Date(ts).toLocaleString("en-UG", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDur(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function activityLabel(a: LeadActivity, agents: Record<string, string>): string {
  switch (a.kind) {
    case "assigned":
      return `Assigned to ${agents[a.to ?? ""] ?? "agent"}`;
    case "unassigned":
      return "Unassigned";
    case "status":
      return `Status → ${STATUS_LABELS[(a.to as SubmissionStatus) ?? "new"] ?? a.to}`;
    case "note":
      return a.note ?? "";
    case "follow_up":
      return `Follow-up set for ${a.followUpAt ?? a.to ?? ""}`;
    case "call":
      return a.note ? `Logged call — ${a.note}` : "Logged call";
    default:
      return "";
  }
}

export default function LeadDetailDrawer({
  lead,
  onClose,
  onChanged,
}: {
  lead: LeadSummary;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [note, setNote] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/dashboard/submissions/${lead.id}`);
    if (res.ok) setDetail(await res.json());
  }, [lead.id]);

  useEffect(() => {
    let active = true;
    fetch(`/api/dashboard/submissions/${lead.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d) setDetail(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lead.id]);

  async function post(action: "note" | "follow_up" | "log_call", payload: Record<string, unknown>) {
    setBusy(true);
    const res = await fetch(`/api/dashboard/submissions/${lead.id}/activity`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload }),
    });
    setBusy(false);
    if (res.ok) {
      setNote("");
      setFollowUp("");
      await load();
      onChanged();
    }
  }

  const submission = detail?.submission ?? lead;
  const agents = detail?.agentNames ?? {};
  const calls = detail?.calls ?? [];

  type Item = { id: string; at: number; label: string; by?: string };
  const items: Item[] = [];
  for (const a of submission.activities ?? []) {
    items.push({ id: a.id, at: Date.parse(a.at), label: activityLabel(a, agents), by: a.byAgentName });
  }
  for (const c of calls) {
    items.push({
      id: c.id,
      at: c.createdAt,
      label: `In-app call · ${CALL_STATUS_LABELS[c.status] ?? c.status}${
        c.durationSec ? ` · ${fmtDur(c.durationSec)}` : ""
      }`,
      by: c.caller.name,
    });
  }
  items.sort((a, b) => b.at - a.at);

  const lastBy = submission.lastContactedBy ? agents[submission.lastContactedBy] ?? "" : "";

  return (
    <div className="cars-edit-drawer" role="dialog" aria-modal="true" aria-label="Lead details">
      <div className="cars-edit-drawer__header">
        <h3>{lead.name}</h3>
        <button type="button" className="dashboard-logout" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="cars-edit-form">
        <div className="lead-detail-meta">
          <div>
            <strong>{submissionTypeLabels[lead.type]}</strong>
            <span className="badge badge--student">{STATUS_LABELS[lead.status]}</span>
          </div>
          <p>{lead.phone}</p>
          {lead.email && <p>{lead.email}</p>}
          {lead.account?.name && <p>Account: {lead.account.name}</p>}
          <p>
            Contacted:{" "}
            {submission.lastContactedAt
              ? `${fmt(submission.lastContactedAt)}${lastBy ? ` · by ${lastBy}` : ""} · ${
                  submission.callCount ?? 0
                } call(s)`
              : "Not yet"}
          </p>
          {submission.followUpAt && <p>Follow-up: {submission.followUpAt}</p>}
        </div>

        <div className="cars-edit-grid">
          <label className="cars-edit-field cars-edit-field--full">
            <span>Add note</span>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What happened on this lead?"
            />
          </label>
          <label className="cars-edit-field">
            <span>Follow-up date</span>
            <input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
          </label>
        </div>

        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginTop: "0.75rem" }}>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !note.trim()}
            onClick={() => post("note", { note })}
          >
            Save note
          </button>
          <button
            type="button"
            className="btn-outline"
            disabled={busy || !followUp}
            onClick={() => post("follow_up", { date: followUp })}
          >
            Set follow-up
          </button>
          <button
            type="button"
            className="btn-outline"
            disabled={busy}
            onClick={() => post("log_call", {})}
          >
            Log out-of-app call
          </button>
        </div>

        <h4 style={{ marginTop: "1.25rem", marginBottom: "0.5rem" }}>Activity</h4>
        {items.length === 0 ? (
          <p className="dashboard-empty">No activity recorded yet.</p>
        ) : (
          <ul className="lead-timeline">
            {items.map((it) => (
              <li key={it.id}>
                <span className="lead-timeline__time">{fmt(it.at)}</span>
                <span className="lead-timeline__label">{it.label}</span>
                {it.by && <span className="lead-timeline__by">{it.by}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
