"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Payout, PayoutStatus } from "@/lib/types";
import { payoutStatusLabels } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";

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
      .then((res) => (res.ok ? res.json() : null))
      .then((json: Payload | null) => {
        if (!active || !json) return;
        setPayouts(Array.isArray(json.payouts) ? json.payouts : []);
        setCommissionPct(json.commissionPct ?? 12);
        setCanApprove(Boolean(json.canApprove));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Payouts</h2>
        <p>
          Vendor payout ledger for reseller stock — created automatically when an order
          completes, {commissionPct}% commission deducted, due two business days later.
          {canApprove
            ? " Approve a payout when it is ready, then mark it paid after the transfer."
            : " Only an admin can approve or mark payouts paid."}
        </p>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-value">{stats.scheduled}</div>
          <div className="stat-title">Scheduled</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.approved}</div>
          <div className="stat-title">Approved</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ fontSize: "1.35rem" }}>
            {formatUGX(stats.due)}
          </div>
          <div className="stat-title">Still to pay</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ fontSize: "1.35rem" }}>
            {formatUGX(stats.paid)}
          </div>
          <div className="stat-title">Paid out</div>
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

      <div className="dashboard-table-wrap">
        {payouts.length === 0 ? (
          <p className="dashboard-empty">
            No payouts yet. Payout lines appear when an order containing reseller stock is
            marked completed.
          </p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Created</th>
                <th>Reseller</th>
                <th>For</th>
                <th>Gross</th>
                <th>Commission</th>
                <th>Net</th>
                <th>Due</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {payouts.map((payout) => (
                <tr key={payout.id}>
                  <td>
                    {new Date(payout.createdAt).toLocaleDateString("en-UG", {
                      day: "numeric",
                      month: "short",
                    })}
                    <div style={{ color: "#777", fontSize: "0.75rem" }}>{payout.ref}</div>
                  </td>
                  <td>
                    <strong>{payout.providerName}</strong>
                  </td>
                  <td>
                    {payout.description}
                    <div style={{ color: "#777", fontSize: "0.75rem" }}>
                      Order {payout.orderRef}
                    </div>
                  </td>
                  <td>{formatUGX(payout.gross)}</td>
                  <td>
                    −{formatUGX(payout.commission)}
                    <div style={{ color: "#777", fontSize: "0.72rem" }}>
                      {payout.commissionPct}%
                    </div>
                  </td>
                  <td>
                    <strong>{formatUGX(payout.net)}</strong>
                  </td>
                  <td>{payout.dueDate}</td>
                  <td>
                    <span className={`badge badge--${tone(payout.status)}`}>
                      {payoutStatusLabels[payout.status]}
                    </span>
                  </td>
                  <td>
                    {busy === payout.id ? (
                      <span style={{ color: "#888", fontSize: "0.78rem" }}>Saving…</span>
                    ) : !canApprove ? (
                      <span style={{ color: "#666", fontSize: "0.78rem" }}>
                        Admin approval
                      </span>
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
                      <span style={{ color: "#666", fontSize: "0.78rem" }}>
                        {payout.paidAt
                          ? new Date(payout.paidAt).toLocaleDateString("en-UG", {
                              day: "numeric",
                              month: "short",
                            })
                          : "—"}
                      </span>
                    )}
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
