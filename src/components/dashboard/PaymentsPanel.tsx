"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAgent } from "@/context/AgentContext";
import type { Payment } from "@/lib/types";
import { paymentMethodLabels, paymentStatusLabels } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";

type ProviderStatus = {
  requested: string;
  active: string;
  fallback: boolean;
  providers: { id: string; configured: boolean; missing: string[] }[];
};

type Payload = { payments: Payment[]; provider: ProviderStatus };

function statusTone(payment: Payment): "pending" | "completed" | "cancelled" {
  if (payment.status === "paid") return "completed";
  if (payment.status === "pending") return "pending";
  return "cancelled";
}

export default function PaymentsPanel() {
  const agent = useAgent();
  const canRefund = agent?.role === "admin";
  const [payments, setPayments] = useState<Payment[]>([]);
  const [provider, setProvider] = useState<ProviderStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/payments");
    if (!res.ok) return;
    const json = (await res.json()) as Payload;
    setPayments(Array.isArray(json.payments) ? json.payments : []);
    setProvider(json.provider ?? null);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/payments")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: Payload | null) => {
        if (!active || !json) return;
        setPayments(Array.isArray(json.payments) ? json.payments : []);
        setProvider(json.provider ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function act(payment: Payment, action: "mark_paid" | "refund") {
    if (
      action === "refund" &&
      !window.confirm(
        `Refund ${formatUGX(payment.amount)} to ${payment.customerName} (${payment.ref})?`,
      )
    ) {
      return;
    }
    setBusy(payment.id);
    setMsg("");
    const res = await fetch("/api/dashboard/payments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: payment.id, action }),
    });
    setBusy(null);
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setMsg(
        action === "mark_paid"
          ? `Payment ${payment.ref} marked paid.`
          : `Payment ${payment.ref} refunded.`,
      );
      setMsgType("ok");
      load();
    } else {
      setMsg(typeof json.error === "string" ? json.error : "Could not update payment.");
      setMsgType("err");
    }
  }

  const stats = useMemo(
    () => ({
      pending: payments.filter((p) => p.status === "pending").length,
      paid: payments.filter((p) => p.status === "paid").length,
      collected: payments
        .filter((p) => p.status === "paid")
        .reduce((sum, p) => sum + p.amount, 0),
      refunded: payments
        .filter((p) => p.status === "refunded")
        .reduce((sum, p) => sum + p.amount, 0),
    }),
    [payments],
  );

  const missingForRequested = provider
    ? provider.providers.find((p) => p.id === provider.requested)?.missing.join(", ")
    : "";

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Payments</h2>
        <p>
          Every order payment: confirm manual collections once the money is received, or
          refund a paid order. Online payments settle automatically via the provider
          webhook.{canRefund ? "" : " Only an admin can refund a paid payment."}
        </p>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-value">{stats.pending}</div>
          <div className="stat-title">Awaiting payment</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.paid}</div>
          <div className="stat-title">Paid</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ fontSize: "1.35rem" }}>
            {formatUGX(stats.collected)}
          </div>
          <div className="stat-title">Collected</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ fontSize: "1.35rem" }}>
            {formatUGX(stats.refunded)}
          </div>
          <div className="stat-title">Refunded</div>
        </div>
      </div>

      {provider && (
        <p className="dashboard-msg" style={{ marginBottom: "1rem", marginTop: 0 }}>
          Payment provider: <strong>{provider.active}</strong>
          {provider.fallback
            ? ` — "${provider.requested}" is selected but not configured (missing: ${missingForRequested}). Falling back to manual payments.`
            : ""}
        </p>
      )}

      {msg && (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginBottom: "1rem", marginTop: 0 }}
        >
          {msg}
        </p>
      )}

      <div className="dashboard-table-wrap">
        {payments.length === 0 ? (
          <p className="dashboard-empty">
            No payments yet. Payments are created automatically when a customer places an
            order.
          </p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Created</th>
                <th>Customer</th>
                <th>For</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td>
                    {new Date(payment.createdAt).toLocaleDateString("en-UG", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    <div style={{ color: "#777", fontSize: "0.75rem" }}>{payment.ref}</div>
                  </td>
                  <td>
                    <strong>{payment.customerName}</strong>
                  </td>
                  <td>
                    {payment.description ?? `${payment.entityType} payment`}
                    <div style={{ color: "#777", fontSize: "0.75rem" }}>
                      {payment.entityType} · {payment.entityId.slice(0, 8).toUpperCase()}
                    </div>
                  </td>
                  <td>
                    <strong>{formatUGX(payment.amount)}</strong>
                  </td>
                  <td>{paymentMethodLabels[payment.method]}</td>
                  <td>
                    <span className={`badge badge--${statusTone(payment)}`}>
                      {paymentStatusLabels[payment.status]}
                    </span>
                    {payment.paidAt && (
                      <div style={{ color: "#777", fontSize: "0.75rem" }}>
                        {new Date(payment.paidAt).toLocaleDateString("en-UG", {
                          day: "numeric",
                          month: "short",
                        })}
                      </div>
                    )}
                  </td>
                  <td>
                    {busy === payment.id ? (
                      <span style={{ color: "#888", fontSize: "0.78rem" }}>Saving…</span>
                    ) : payment.status === "pending" ? (
                      <button
                        type="button"
                        className="upload-btn upload-btn--ok"
                        onClick={() => act(payment, "mark_paid")}
                      >
                        Mark paid
                      </button>
                    ) : payment.status === "paid" ? (
                      canRefund ? (
                        <button
                          type="button"
                          className="upload-btn upload-btn--danger"
                          onClick={() => act(payment, "refund")}
                        >
                          Refund
                        </button>
                      ) : (
                        <span style={{ color: "#666", fontSize: "0.78rem" }}>—</span>
                      )
                    ) : (
                      <span style={{ color: "#666", fontSize: "0.78rem" }}>—</span>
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
