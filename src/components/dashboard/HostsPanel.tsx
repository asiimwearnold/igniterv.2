"use client";

import Link from "next/link";
import PhoneContact from "./PhoneContact";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { HostApplication, HostApplicationStatus } from "@/lib/types";
import { hostApplicationStatusLabels } from "@/lib/types";
import { getPlan } from "@/data/rental-plans";
import ExcelImport from "@/components/shell/ExcelImport";
import BottomSheet from "@/components/shell/BottomSheet";
import { formatRate, formatUGX } from "@/lib/pricing";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";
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
  const [filter, setFilter] = useState<HostApplicationStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/hosts");
    if (res.ok) setApps(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/hosts")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load host applications.");
        return res.json() as Promise<HostApplication[]>;
      })
      .then((data) => {
        if (active) {
          setApps(Array.isArray(data) ? data : []);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) {
          setLoadError(e instanceof Error ? e.message : "Could not load host applications.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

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
          ? "Host approved: the car is now live as a rental listing."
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
        `Host approved: car passed inspection (${json.evaluation?.score ?? "â€”"}/100) and is now live as a rental listing.`,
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

  const filtered = filter === "all" ? apps : apps.filter((a) => a.status === filter);
  const statusCount = (s: HostApplicationStatus | "all") =>
    s === "all" ? apps.length : apps.filter((a) => a.status === s).length;

  return (
    <>
      <PageHead
        title="Hosts"
        sub="Owners who want to rent out their cars: approve to publish the car as a rental listing on the selected plan"
        actions={
          <ExcelImport
            endpoint="/api/dashboard/hosts/import"
            templateUrl="/templates/host-fleet.xlsx"
            label="Import host fleet (Excel)"
            onDone={load}
          />
        }
      />

      <KpiStrip
        label="Filter host applications"
        items={[
          { key: "all", label: "All applications", value: statusCount("all"), active: filter === "all", onSelect: () => setFilter("all") },
          { key: "pending", label: "Pending review", value: stats.pending, active: filter === "pending", onSelect: () => setFilter("pending") },
          { key: "approved", label: "Approved hosts", value: stats.approved, active: filter === "approved", onSelect: () => setFilter("approved") },
          { key: "rejected", label: "Rejected", value: stats.rejected, active: filter === "rejected", onSelect: () => setFilter("rejected") },
        ]}
      />

      {msg && !approving && (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginBottom: "1rem", marginTop: 0 }}
        >
          {msg}
        </p>
      )}

      {/* Approval drawer: the inspection checklist runs before the car goes live */}
      <BottomSheet
        variant="drawer"
        open={approving !== null}
        onClose={() => setApproving(null)}
        title={approving ? `Inspection before approval: ${approving.carName}` : "Inspection"}
        footer={
          <>
            <button
              type="button"
              className="sheet-foot__btn sheet-foot__btn--ghost"
              onClick={() => setApproving(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="host-approve-form"
              className="btn-primary sheet-foot__btn"
              disabled={busy === approving?.id}
            >
              {busy === approving?.id ? "Publishingâ€¦" : "Approve & publish"}
            </button>
          </>
        }
      >
        {approving && (
          <form id="host-approve-form" onSubmit={approveWithInspection} className="cars-edit-form">
            {msg && (
              <p
                className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
                role="alert"
                style={{ marginBottom: "0.85rem" }}
              >
                {msg}
              </p>
            )}
            <p
              style={{
                color: "#888",
                fontSize: "0.82rem",
                margin: "0 0 0.75rem",
              }}
            >
              Owner: {approving.ownerName} Â· {approving.carYear ? `${approving.carYear} Â· ` : ""}
              {approving.carCategory} Â· {approving.carCondition} Â·{" "}
              {formatRate(approving.expectedDailyRate)}. The car can only go live as
              a rental when the checklist meets the Ignite RV standard (at least{" "}
              {INSPECTION_STANDARD.minScore}/100 and every critical check passing).
            </p>
            <div className="cars-edit-grid">
              <InspectionFields key={approving.id} />
            </div>
          </form>
        )}
      </BottomSheet>

      <Panel
        title="Host applications"
        meta={
          loading
            ? "Loadingâ€¦"
            : `${filtered.length} shown Â· ${formatUGX(stats.planRevenue)} monthly fees (approved)`
        }
      >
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
            message={
              apps.length === 0
                ? "No host applications yet. Owners apply from the /hosts page."
                : "No host applications match this filter."
            }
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
                <th>Submitted</th>
                <th>Owner</th>
                <th>Car</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => {
                const plan = getPlan(a.planId);
                const carMeta = [
                  a.carYear ? String(a.carYear) : "",
                  a.carCategory,
                  a.carCondition,
                  formatRate(a.expectedDailyRate),
                  a.hasInsurance ? "Insured" : "",
                ]
                  .filter(Boolean)
                  .join(" Â· ");
                return (
                  <tr key={a.id}>
                    <td>
                      <span className="dash-cell__main">
                        {new Date(a.createdAt).toLocaleDateString("en-UG", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </td>
                    <td>
                      <div className="dash-cell">
                        <span className="dash-cell__main dash-trunc" title={a.ownerName}>
                          {a.ownerName}
                        </span>
                        <span
                          className="dash-cell__sub dash-trunc"
                          title={[a.phone, a.email].filter(Boolean).join(" Â· ")}
                        >
                          <PhoneContact phone={a.phone} name={a.ownerName} />
                          {a.email ? ` Â· ${a.email}` : ""}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="dash-cell">
                        <span
                          className="dash-cell__main dash-trunc"
                          title={[a.carName, a.notes ? `Note: ${a.notes}` : ""]
                            .filter(Boolean)
                            .join("\n")}
                        >
                          {a.carName}
                        </span>
                        <span className="dash-cell__sub dash-trunc" title={carMeta}>
                          {carMeta}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="dash-cell">
                        <span className="dash-cell__main">{plan?.name ?? a.planId}</span>
                        <span className="dash-cell__sub">
                          {plan
                            ? `${plan.commissionPct}% fee Â· ${
                                plan.monthlyFee === 0
                                  ? "no monthly fee"
                                  : `${formatUGX(plan.monthlyFee)}/mo`
                              }`
                            : ""}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="dash-status">
                        <span className={`badge badge--${a.status}`}>
                          {hostApplicationStatusLabels[a.status]}
                        </span>
                        {a.inspection && (
                          <span
                            className="dash-cell__sub"
                            style={{
                              color: evaluateInspection(a.inspection).ok ? "#7ee2a0" : "#f0b429",
                            }}
                          >
                            {evaluateInspection(a.inspection).score}/100
                          </span>
                        )}
                        {a.publishedListingId && (
                          <Link
                            href={listingHref(a.carName, a.publishedListingId)}
                            className="service-link"
                          >
                            Listing â†’
                          </Link>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="dash-actions">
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
                            {busy === a.id ? "Workingâ€¦" : "Inspect & approve"}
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
          </div>
        )}
      </Panel>
    </>
  );
}
