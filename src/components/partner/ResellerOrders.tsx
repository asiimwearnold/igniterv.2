"use client";

import { useEffect, useState } from "react";
import { formatUGX } from "@/lib/pricing";

type PartnerOrderLine = {
  orderId: string;
  orderRef: string;
  createdAt: string;
  status: string;
  paymentStatus?: string;
  fulfilment: string;
  customerName: string;
  item: {
    listingId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  };
};

/** Order lines containing this reseller's stock (only their own items). */
export default function ResellerOrders() {
  const [lines, setLines] = useState<PartnerOrderLine[] | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/partner/orders")
      .then((res) => (res.ok ? res.json() : []))
      .then((json: PartnerOrderLine[]) => {
        if (active) setLines(Array.isArray(json) ? json : []);
      })
      .catch(() => {
        if (active) setLines([]);
      });
    return () => {
      active = false;
    };
  }, []);

  if (lines === null) return <p className="mp-empty">Loading orders…</p>;
  if (lines.length === 0) {
    return (
      <div className="garage-panel">
        <div className="mp-empty">
          <p>No orders for your items yet. Orders appear here as soon as a customer buys.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="garage-panel">
      {lines.map((line) => (
        <article
          key={`${line.orderId}-${line.item.listingId}`}
          className="garage-card"
          style={{ marginBottom: "0.75rem" }}
        >
          <div className="garage-card__main">
            <span className="garage-card__kind">
              Order {line.orderRef} ·{" "}
              {new Date(line.createdAt).toLocaleDateString("en-UG", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}{" "}
              · {line.fulfilment === "delivery" ? "Delivery" : "Pick-up"}
            </span>
            <h3>
              {line.item.name} × {line.item.quantity}
            </h3>
            <p>
              {line.customerName} · {formatUGX(line.item.lineTotal)}
              {line.paymentStatus ? ` · Payment: ${line.paymentStatus}` : ""}
            </p>
          </div>
          <div className="garage-card__side">
            <span className={`status-badge status-badge--${line.status}`}>
              {line.status.replace(/_/g, " ")}
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}
