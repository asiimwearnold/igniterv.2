"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAgent } from "@/context/AgentContext";
import type { Payment, PaymentStatus } from "@/lib/types";
import { paymentMethodLabels, paymentStatusLabels } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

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
  const [filter, setFilter] = useState<PaymentStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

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
      .then((res) => {
        if (!res.ok) throw new Error("Could not load payments.");
        return res.json() as Promise<Payload>;
      })
      .then((json) => {
        if (!active) return;
        setPayments(Array.isArray(json.payments) ? json.payments : []);
        setProvider(json.provider ?? null);
        setLoadError(null);
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load payments.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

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

  const filtered = filter === "all" ? payments : payments.filter((p) => p.status === filter);
  const expiredCount = payments.filter((p) => p.status === "expired").length;

  return (
    <>
      <PageHead
        title="Payments"
        sub={`Confirm manual collections once the money is received, or refund a paid order; online payments settle via webhook${
          canRefund ? "" : " · only an admin can refund"
        }`}
      />

      <KpiStrip
        label="Filter payments"
        items={[
          { key: "all", label: "All payments", value: payments.length, active: filter === "all", onSelect: () => setFilter("all") },
          { key: "pending", label: "Awaiting payment", value: stats.pending, active: filter === "pending", onSelect: () => setFilter("pending") },
          { key: "paid", label: "Paid", value: stats.paid, active: filter === "paid", onSelect: () => setFilter("paid") },
          { key: "expired", label: "Expired", value: expiredCount, active: filter === "expired", onSelect: () => setFilter("expired") },
          {
            key: "refunded",
            label: "Refunded",
            value: payments.filter((p) => p.status === "refunded").length,
            active: filter === "refunded",
            onSelect: () => setFilter("refunded"),
          },
        ]}
      />

      {provider && (
        <p className="dashboard-msg" style={{ marginBottom: "1rem", marginTop: 0 }}>
          Payment provider: <strong>{provider.active}</strong>
          {provider.fallback
            ? `: "${provider.requested}" is selected but not configured (missing: ${missingForRequested}). Falling back to manual payments.`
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

      <Panel
        title="Payments"
        meta={
          loading
            ? "Loading…"
            : `${filtered.length} shown · ${formatUGX(stats.collected)} collected · ${formatUGX(stats.refunded)} refunded`
        }
      >
        {loading ? (
          <ListState kind="loading" rows={5} />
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
              payments.length === 0
                ? "No payments yet. Payments are created automatically when a customer places an order."
                : "No payments match this filter."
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
                <th>Customer</th>
                <th>For</th>
                <th className="dash-num">Amount</th>
                <th>Method</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((payment) => (
                <tr key={payment.id}>
                  <td>
                    <div className="dash-cell">
                      <span className="dash-cell__main">
                        {new Date(payment.createdAt).toLocaleDateString("en-UG", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <span className="dash-ref">{payment.ref}</span>
                    </div>
                  </td>
                  <td>
                    <span className="dash-cell__main dash-trunc" title={payment.customerName}>
                      {payment.customerName}
                    </span>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <span
                        className="dash-cell__main dash-trunc"
                        title={payment.description ?? `${payment.entityType} payment`}
                      >
                        {payment.description ?? `${payment.entityType} payment`}
                      </span>
                      <span className="dash-cell__sub">
                        {payment.entityType} · {payment.entityId.slice(0, 8).toUpperCase()}
                      </span>
                    </div>
                  </td>
                  <td className="dash-num">
                    <span className="dash-cell__main">{formatUGX(payment.amount)}</span>
                  </td>
                  <td>{paymentMethodLabels[payment.method]}</td>
                  <td>
                    <div className="dash-status">
                      <span className={`badge badge--${statusTone(payment)}`}>
                        {paymentStatusLabels[payment.status]}
                      </span>
                      {payment.paidAt && (
                        <span className="dash-cell__sub">
                          {new Date(payment.paidAt).toLocaleDateString("en-UG", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="dash-num">
                    <div className="dash-actions">
                    {busy === payment.id ? (
                      <span className="dash-cell__sub">Saving…</span>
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
                        <span className="dash-cell__sub">—</span>
                      )
                    ) : (
                      <span className="dash-cell__sub">—</span>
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
