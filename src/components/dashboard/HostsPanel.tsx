"use client";

import Link from "next/link";
import PhoneContact from "./PhoneContact";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { HostApplication } from "@/lib/types";
import { hostApplicationStatusLabels } from "@/lib/types";
import { getPlan } from "@/data/rental-plans";
import ExcelImport from "@/components/shell/ExcelImport";
import { formatRate, formatUGX } from "@/lib/pricing";
import { listingHref } from "@/lib/slug";
import {
  INSPECTION_STANDARD,
  evaluateInspection,
} from "@/lib/inspection-standard";
import InspectionFields, {
  inspectionInputFromForm,
} from "./InspectionFields";

export default function HostsPanel() {
  const [apps, setApps] = useState<HostApplication[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [approving, setApproving] = useState<HostApplication | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/hosts");
    if (res.ok) setApps(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/hosts")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: HostApplication[]) => {
        if (active) setApps(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function act(id: string, action: "approve" | "reject") {
    setBusy(id);
    setMsg("");
    const res = await fetch("/api/dashboard/hosts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setMsg(
        action === "approve"
          ? "Host approved — the car is now live as a rental listing."
          : "Host application rejected.",
      );
      setMsgType("ok");
      load();
    } else {
      setMsg(json.error ?? "Action failed.");
      setMsgType("err");
    }
  }

  async function approveWithInspection(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!approving) return;
    const data = new FormData(e.currentTarget);
    const inspection = inspectionInputFromForm(data);
    setBusy(approving.id);
    setMsg("");
    const res = await fetch("/api/dashboard/hosts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: approving.id,
        action: "approve",
        inspection,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setMsg(
        `Host approved — car passed inspection (${json.evaluation?.score ?? "—"}/100) and is now live as a rental listing.`,
      );
      setMsgType("ok");
      setApproving(null);
      load();
    } else {
      setMsg(json.error ?? "Action failed.");
      setMsgType("err");
    }
  }

  async function remove(id: string, name: string) {
    if (!confirm(`Delete the host application for "${name}"?`)) return;
    setBusy(id);
    const res = await fetch(`/api/dashboard/hosts?id=${id}`, { method: "DELETE" });
    setBusy(null);
    if (res.ok) {
      setMsg("Host application deleted.");
      setMsgType("ok");
      load();
    } else {
      setMsg("Delete failed.");
      setMsgType("err");
    }
  }

  const stats = useMemo(() => {
    const approved = apps.filter((a) => a.status === "approved");
    const planRevenue = approved.reduce(
      (sum, a) => sum + (getPlan(a.planId)?.monthlyFee ?? 0),
      0,
    );
    return {
      pending: apps.filter((a) => a.status === "pending").length,
      approved: approved.length,
      rejected: apps.filter((a) => a.status === "rejected").length,
      planRevenue,
    };
  }, [apps]);

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Host Programme</h2>
        <p>
          Owners who want to rent out their cars — approve to publish the car as a rental
          listing on the selected plan
        </p>
      </div>

      <ExcelImport
        endpoint="/api/dashboard/hosts/import"
        templateUrl="/templates/host-fleet.xlsx"
        label="Import host fleet (Excel)"
        onDone={load}
      />

      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-value">{stats.pending}</div>
          <div className="stat-title">Pending review</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.approved}</div>
          <div className="stat-title">Approved hosts</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.rejected}</div>
          <div className="stat-title">Rejected</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ fontSize: "1.35rem" }}>
            {formatUGX(stats.planRevenue)}
          </div>
          <div className="stat-title">Monthly plan fees (approved)</div>
        </div>
      </div>

      {msg && (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginBottom: "1rem", marginTop: 0 }}
        >
          {msg}
        </p>
      )}

      {approving && (
        <div className="cars-edit-drawer">
          <div className="cars-edit-drawer__header">
            <h3>Inspection before approval — {approving.carName}</h3>
            <button
              type="button"
              className="dashboard-logout"
              onClick={() => setApproving(null)}
            >
              Cancel
            </button>
          </div>
          <p
            style={{
              color: "#888",
              fontSize: "0.82rem",
              margin: "0 0 0.75rem",
              maxWidth: 720,
            }}
          >
            Owner: {approving.ownerName} · {approving.carYear ? `${approving.carYear} · ` : ""}
            {approving.carCategory} · {approving.carCondition} ·{" "}
            {formatRate(approving.expectedDailyRate)}. The car can only go live as
            a rental when the checklist meets the Ignite RV standard (at least{" "}
            {INSPECTION_STANDARD.minScore}/100 and every critical check passing).
          </p>
          <form onSubmit={approveWithInspection} className="cars-edit-form">
            <div className="cars-edit-grid">
              <InspectionFields key={approving.id} />
            </div>
            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
              <button
                type="submit"
                className="btn-primary"
                disabled={busy === approving.id}
              >
                {busy === approving.id ? "Publishing…" : "Approve & publish"}
              </button>
              <button
                type="button"
                className="dashboard-logout"
                onClick={() => setApproving(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="dashboard-table-wrap">
        {apps.length === 0 ? (
          <p className="dashboard-empty">
            No host applications yet. Owners apply from the /hosts page.
          </p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Submitted</th>
                <th>Owner</th>
                <th>Car</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {apps.map((a) => {
                const plan = getPlan(a.planId);
                return (
                  <tr key={a.id}>
                    <td>
                      {new Date(a.createdAt).toLocaleDateString("en-UG", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td>
                      <strong>{a.ownerName}</strong>
                      <div style={{ color: "#888", fontSize: "0.8rem" }}>
                        <PhoneContact phone={a.phone} name={a.ownerName} />
                        {a.email ? ` · ${a.email}` : ""}
                      </div>
                    </td>
                    <td>
                      <strong>{a.carName}</strong>
                      <div style={{ color: "#888", fontSize: "0.8rem" }}>
                        {a.carYear ? `${a.carYear} · ` : ""}
                        {a.carCategory} · {a.carCondition}
                      </div>
                      <div style={{ color: "#7ee2a0", fontSize: "0.78rem" }}>
                        {formatRate(a.expectedDailyRate)}
                      </div>
                      {a.hasInsurance && (
                        <div style={{ color: "#777", fontSize: "0.75rem" }}>Insured</div>
                      )}
                      {a.notes && (
                        <div style={{ color: "#777", fontSize: "0.75rem", maxWidth: 240 }}>
                          {a.notes}
                        </div>
                      )}
                    </td>
                    <td>
                      <strong>{plan?.name ?? a.planId}</strong>
                      <div style={{ color: "#888", fontSize: "0.78rem" }}>
                        {plan
                          ? `${plan.commissionPct}% fee · ${
                              plan.monthlyFee === 0
                                ? "no monthly fee"
                                : `${formatUGX(plan.monthlyFee)}/mo`
                            }`
                          : ""}
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge--${a.status}`}>
                        {hostApplicationStatusLabels[a.status]}
                      </span>
                      {a.inspection && (
                        <div
                          style={{
                            color: evaluateInspection(a.inspection).ok
                              ? "#7ee2a0"
                              : "#f0b429",
                            fontSize: "0.76rem",
                            marginTop: "0.25rem",
                          }}
                        >
                          Inspection {evaluateInspection(a.inspection).score}/100
                        </div>
                      )}
                      {a.publishedListingId && (
                        <div style={{ marginTop: "0.35rem" }}>
                          <Link
                            href={listingHref(a.carName, a.publishedListingId)}
                            className="service-link"
                            style={{ fontSize: "0.78rem" }}
                          >
                            View listing →
                          </Link>
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                        {a.status !== "approved" && (
                          <button
                            type="button"
                            className="upload-btn upload-btn--ok"
                            disabled={busy === a.id}
                            onClick={() => {
                              setMsg("");
                              setApproving(a);
                            }}
                          >
                            {busy === a.id ? "Working…" : "Inspect & approve"}
                          </button>
                        )}
                        {a.status === "pending" && (
                          <button
                            type="button"
                            className="upload-btn"
                            disabled={busy === a.id}
                            onClick={() => act(a.id, "reject")}
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          className="upload-btn upload-btn--danger"
                          disabled={busy === a.id}
                          onClick={() => remove(a.id, a.carName)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
