"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Payout, PayoutStatus } from "@/lib/types";
import { payoutStatusLabels } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

type Payload = { payouts: Payout[]; commissionPct: number; canApprove: boolean };

function tone(status: PayoutStatus): "pending" | "completed" | "cancelled" {
  if (status === "paid") return "completed";
  if (status === "approved") return "pending";
  return "pending";
}

export default function PayoutsPanel() {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [commissionPct, setCommissionPct] = useState(12);
  const [canApprove, setCanApprove] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [filter, setFilter] = useState<PayoutStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/payouts");
    if (!res.ok) return;
    const json = (await res.json()) as Payload;
    setPayouts(Array.isArray(json.payouts) ? json.payouts : []);
    setCommissionPct(json.commissionPct ?? 12);
    setCanApprove(Boolean(json.canApprove));
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/payouts")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load payouts.");
        return res.json() as Promise<Payload>;
      })
      .then((json) => {
        if (!active) return;
        setPayouts(Array.isArray(json.payouts) ? json.payouts : []);
        setCommissionPct(json.commissionPct ?? 12);
        setCanApprove(Boolean(json.canApprove));
        setLoadError(null);
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load payouts.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function act(payout: Payout, action: "approve" | "mark_paid") {
    if (
      action === "mark_paid" &&
      !window.confirm(`Mark payout ${payout.ref} (${formatUGX(payout.net)}) as paid?`)
    ) {
      return;
    }
    setBusy(payout.id);
    setMsg("");
    const res = await fetch("/api/dashboard/payouts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: payout.id, action }),
    });
    setBusy(null);
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setMsg(
        action === "approve"
          ? `Payout ${payout.ref} approved.`
          : `Payout ${payout.ref} marked paid.`,
      );
      setMsgType("ok");
      load();
    } else {
      setMsg(typeof json.error === "string" ? json.error : "Could not update payout.");
      setMsgType("err");
    }
  }

  const stats = useMemo(
    () => ({
      scheduled: payouts.filter((p) => p.status === "pending").length,
      approved: payouts.filter((p) => p.status === "approved").length,
      due: payouts
        .filter((p) => p.status !== "paid")
        .reduce((sum, p) => sum + p.net, 0),
      paid: payouts
        .filter((p) => p.status === "paid")
        .reduce((sum, p) => sum + p.net, 0),
    }),
    [payouts],
  );

  const filtered = filter === "all" ? payouts : payouts.filter((p) => p.status === filter);
  const paidCount = payouts.filter((p) => p.status === "paid").length;

  return (
    <>
      <PageHead
        title="Payouts"
        sub={`Vendor payouts for reseller stock · ${commissionPct}% commission · due 2 business days after completion${
          canApprove ? "" : " · only an admin can approve or mark paid"
        }`}
      />

      <KpiStrip
        label="Filter payouts"
        items={[
          { key: "all", label: "All payouts", value: payouts.length, active: filter === "all", onSelect: () => setFilter("all") },
          { key: "pending", label: "Scheduled", value: stats.scheduled, active: filter === "pending", onSelect: () => setFilter("pending") },
          { key: "approved", label: "Approved", value: stats.approved, active: filter === "approved", onSelect: () => setFilter("approved") },
          { key: "paid", label: "Paid", value: paidCount, active: filter === "paid", onSelect: () => setFilter("paid") },
        ]}
      />

      {msg && (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginBottom: "1rem", marginTop: 0 }}
        >
          {msg}
        </p>
      )}

      <Panel
        title="Payout ledger"
        meta={
          loading
            ? "Loading…"
            : `${filtered.length} shown · ${formatUGX(stats.due)} still to pay · ${formatUGX(stats.paid)} paid out`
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
              payouts.length === 0
                ? "No payouts yet. Payout lines appear when an order containing reseller stock is marked completed."
                : "No payouts match this filter."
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
                <th>Created</th>
                <th>Reseller</th>
                <th>For</th>
                <th className="dash-num">Gross</th>
                <th className="dash-num">Commission</th>
                <th className="dash-num">Net</th>
                <th>Due</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((payout) => (
                <tr key={payout.id}>
                  <td>
                    <div className="dash-cell">
                      <span className="dash-cell__main">
                        {new Date(payout.createdAt).toLocaleDateString("en-UG", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                      <span className="dash-ref">{payout.ref}</span>
                    </div>
                  </td>
                  <td>
                    <span className="dash-cell__main dash-trunc" title={payout.providerName}>
                      {payout.providerName}
                    </span>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <span className="dash-cell__main dash-trunc" title={payout.description}>
                        {payout.description}
                      </span>
                      <span className="dash-cell__sub">Order {payout.orderRef}</span>
                    </div>
                  </td>
                  <td className="dash-num">{formatUGX(payout.gross)}</td>
                  <td className="dash-num">
                    −{formatUGX(payout.commission)}{" "}
                    <span className="dash-cell__sub">({payout.commissionPct}%)</span>
                  </td>
                  <td className="dash-num">
                    <span className="dash-cell__main">{formatUGX(payout.net)}</span>
                  </td>
                  <td>{payout.dueDate}</td>
                  <td>
                    <div className="dash-status">
                      <span className={`badge badge--${tone(payout.status)}`}>
                        {payoutStatusLabels[payout.status]}
                      </span>
                    </div>
                  </td>
                  <td className="dash-num">
                    <div className="dash-actions">
                    {busy === payout.id ? (
                      <span className="dash-cell__sub">Saving…</span>
                    ) : !canApprove ? (
                      <span className="dash-cell__sub">Admin approval</span>
                    ) : payout.status === "pending" ? (
                      <button
                        type="button"
                        className="upload-btn upload-btn--ok"
                        onClick={() => act(payout, "approve")}
                      >
                        Approve
                      </button>
                    ) : payout.status === "approved" ? (
                      <button
                        type="button"
                        className="upload-btn upload-btn--ok"
                        onClick={() => act(payout, "mark_paid")}
                      >
                        Mark paid
                      </button>
                    ) : (
                      <span className="dash-cell__sub">
                        {payout.paidAt
                          ? new Date(payout.paidAt).toLocaleDateString("en-UG", {
                              day: "numeric",
                              month: "short",
                            })
                          : "—"}
                      </span>
                    )}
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
