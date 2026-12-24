"use client";

import PhoneContact from "./PhoneContact";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Order, OrderStatus } from "@/lib/types";
import { orderFulfilmentLabels, orderStatusLabels } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";

const STATUSES: OrderStatus[] = [
  "requested",
  "confirmed",
  "ready",
  "completed",
  "cancelled",
];

export default function OrdersPanel() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/orders");
    if (res.ok) setOrders(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/orders")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Order[]) => {
        if (active) setOrders(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function updateStatus(id: string, status: OrderStatus) {
    setBusy(id);
    setMsg("");
    const res = await fetch("/api/dashboard/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    setBusy(null);
    if (res.ok) {
      setMsg("Order status updated.");
      setMsgType("ok");
      load();
    } else {
      const json = await res.json().catch(() => ({}));
      setMsg(json.error ?? "Could not update order.");
      setMsgType("err");
    }
  }

  const stats = useMemo(
    () => ({
      requested: orders.filter((o) => o.status === "requested").length,
      active: orders.filter((o) => o.status === "confirmed" || o.status === "ready").length,
      completed: orders.filter((o) => o.status === "completed").length,
      value: orders
        .filter((o) => o.status !== "cancelled")
        .reduce((sum, o) => sum + o.total, 0),
    }),
    [orders],
  );

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Equipment Orders</h2>
        <p>
          Order requests from customer accounts — confirm stock and fulfilment, and track
          payment status under Payments
        </p>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-value">{stats.requested}</div>
          <div className="stat-title">Awaiting confirmation</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.active}</div>
          <div className="stat-title">Confirmed / ready</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.completed}</div>
          <div className="stat-title">Completed</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ fontSize: "1.35rem" }}>
            {formatUGX(stats.value)}
          </div>
          <div className="stat-title">Order value</div>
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
        {orders.length === 0 ? (
          <p className="dashboard-empty">
            No orders yet. Orders requested from the cart and checkout appear here.
          </p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Requested</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Fulfilment</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    {new Date(order.createdAt).toLocaleDateString("en-UG", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    <div style={{ color: "#777", fontSize: "0.75rem" }}>
                      {order.id.slice(0, 8).toUpperCase()}
                    </div>
                  </td>
                  <td>
                    <strong>{order.customerName}</strong>
                    <div style={{ color: "#888", fontSize: "0.8rem" }}>
                      <PhoneContact phone={order.phone} name={order.customerName} />
                    </div>
                  </td>
                  <td>
                    {order.items.map((item) => (
                      <div key={item.listingId}>
                        {item.name} × {item.quantity}{" "}
                        <span style={{ color: "#888" }}>
                          ({formatUGX(item.lineTotal)})
                        </span>
                      </div>
                    ))}
                    {order.notes && (
                      <div style={{ color: "#777", fontSize: "0.78rem" }}>
                        Note: {order.notes}
                      </div>
                    )}
                  </td>
                  <td>
                    {orderFulfilmentLabels[order.fulfilment]}
                    {order.deliveryAddress && (
                      <div style={{ color: "#888", fontSize: "0.78rem" }}>
                        {order.deliveryAddress}
                      </div>
                    )}
                  </td>
                  <td>
                    <strong>{formatUGX(order.total)}</strong>
                  </td>
                  <td>
                    <span className={`badge badge--${order.status}`}>
                      {orderStatusLabels[order.status]}
                    </span>
                    {order.paymentStatus && (
                      <div style={{ color: "#888", fontSize: "0.75rem", marginTop: "0.25rem" }}>
                        Payment: {order.paymentStatus}
                      </div>
                    )}
                    <div style={{ marginTop: "0.4rem" }}>
                      {busy === order.id ? (
                        <span style={{ color: "#888", fontSize: "0.78rem" }}>Saving…</span>
                      ) : (
                        <select
                          className="status-select"
                          value={order.status}
                          aria-label={`Update status for ${order.customerName}`}
                          onChange={(e) =>
                            updateStatus(order.id, e.target.value as OrderStatus)
                          }
                        >
                          {STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {orderStatusLabels[status]}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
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
