"use client";

import { useEffect, useState } from "react";
import { formatUGX } from "@/lib/pricing";
import type { Payout } from "@/lib/types";
import { payoutStatusLabels } from "@/lib/types";

function tone(status: Payout["status"]): "pending" | "completed" | "cancelled" {
  if (status === "paid") return "completed";
  return "pending";
}

/** This reseller's payout statements (gross, commission, net, due date). */
export default function ResellerPayouts() {
  const [payouts, setPayouts] = useState<Payout[] | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/partner/payouts")
      .then((res) => (res.ok ? res.json() : []))
      .then((json: Payout[]) => {
        if (active) setPayouts(Array.isArray(json) ? json : []);
      })
      .catch(() => {
        if (active) setPayouts([]);
      });
    return () => {
      active = false;
    };
  }, []);

  if (payouts === null) return <p className="mp-empty">Loading payouts…</p>;
  if (payouts.length === 0) {
    return (
      <div className="garage-panel">
        <div className="mp-empty">
          <p>
            No payouts yet. When an order for your stock is completed, a payout line is
            scheduled here (net of commission, due two business days later).
          </p>
        </div>
      </div>
    );
  }

  const outstanding = payouts
    .filter((p) => p.status !== "paid")
    .reduce((sum, p) => sum + p.net, 0);
  const paid = payouts
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.net, 0);

  return (
    <div className="garage-panel">
      <p className="sell-note" style={{ marginTop: 0 }}>
        Outstanding <strong>{formatUGX(outstanding)}</strong> · Paid to date{" "}
        <strong>{formatUGX(paid)}</strong>
      </p>
      {payouts.map((payout) => (
        <article key={payout.id} className="garage-card" style={{ marginBottom: "0.75rem" }}>
          <div className="garage-card__main">
            <span className="garage-card__kind">
              {payout.ref} · Order {payout.orderRef} · Due {payout.dueDate}
            </span>
            <h3>{payout.description}</h3>
            <p>
              Gross {formatUGX(payout.gross)} − fee {payout.commissionPct}% (
              {formatUGX(payout.commission)})
            </p>
          </div>
          <div className="garage-card__side">
            <strong>{formatUGX(payout.net)}</strong>
            <span className={`status-badge status-badge--${tone(payout.status)}`}>
              {payoutStatusLabels[payout.status]}
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}
