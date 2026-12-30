"use client";

import PhoneContact from "./PhoneContact";
import { useCallback, useEffect, useState } from "react";
import type { Order, OrderStatus } from "@/lib/types";
import { orderFulfilmentLabels, orderStatusLabels, paymentStatusLabels } from "@/lib/types";
import { ORDER_TRANSITIONS, nextStatuses } from "@/platform/transitions";
import { formatUGX } from "@/lib/pricing";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

const ORDER_STATUSES: OrderStatus[] = ["requested", "confirmed", "ready", "completed", "cancelled"];

/**
 * The select offers only moves the transition table allows (the same table the
 * route enforces), so a finished order has no dropdown at all.
 */
const NEXT_STATUSES = Object.fromEntries(
  ORDER_STATUSES.map((status) => [status, nextStatuses(ORDER_TRANSITIONS, status)]),
) as Record<OrderStatus, OrderStatus[]>;

type Filter = "all" | OrderStatus | "active";

export default function OrdersPanel() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/orders");
    if (res.ok) setOrders(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/orders")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load orders.");
        return res.json() as Promise<Order[]>;
      })
      .then((data) => {
        if (active) {
          setOrders(Array.isArray(data) ? data : []);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load orders.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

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

  const activeCount = orders.filter((o) => o.status === "confirmed" || o.status === "ready").length;
  const value = orders.filter((o) => o.status !== "cancelled").reduce((sum, o) => sum + o.total, 0);
  const filtered = orders.filter((o) => {
    if (filter === "all") return true;
    if (filter === "active") return o.status === "confirmed" || o.status === "ready";
    return o.status === filter;
  });
  const count = (f: Filter) =>
    f === "all"
      ? orders.length
      : f === "active"
        ? activeCount
        : orders.filter((o) => o.status === f).length;

  const tiles: { key: Filter; label: string }[] = [
    { key: "all", label: "All orders" },
    { key: "requested", label: "Requested" },
    { key: "active", label: "Confirmed / ready" },
    { key: "completed", label: "Completed" },
    { key: "cancelled", label: "Cancelled" },
  ];

  return (
    <>
      <PageHead
        title="Orders"
        sub="Order requests from customer accounts: confirm stock and fulfilment; payments live under Payments"
      />

      <KpiStrip
        label="Filter orders"
        items={tiles.map((t) => ({
          key: t.key,
          label: t.label,
          value: count(t.key),
          active: filter === t.key,
          onSelect: () => setFilter(t.key),
        }))}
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
        title="Orders"
        meta={loading ? "Loading…" : `${filtered.length} shown · ${formatUGX(value)} order value`}
      >
        {loading ? (
          <ListState kind="loading" rows={5} />
        ) : loadError ? (
          <ListState
            kind="error"
            message={loadError}
            onRetry={() => {
              setLoading(true);
              setReloadKey((k) => k + 1);
            }}
          />
        ) : filtered.length === 0 ? (
          <ListState
            kind="empty"
            message={
              orders.length === 0
                ? "No orders yet. Orders requested from the cart and checkout appear here."
                : "No orders match this filter."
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
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th className="dash-num">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => {
                  const itemSummary = order.items
                    .map((item) => `${item.name} × ${item.quantity}`)
                    .join(", ");
                  const itemsTitle = [itemSummary, order.notes ? `Note: ${order.notes}` : ""]
                    .filter(Boolean)
                    .join("\n");
                  const fulfilment = orderFulfilmentLabels[order.fulfilment];
                  const nextStatusesForOrder = NEXT_STATUSES[order.status] ?? [];
                  return (
                    <tr key={order.id}>
                      <td>
                        <div className="dash-cell">
                          <span className="dash-cell__main">
                            {new Date(order.createdAt).toLocaleDateString("en-UG", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          <span className="dash-ref">{order.id.slice(0, 8).toUpperCase()}</span>
                        </div>
                      </td>
                      <td>
                        <div className="dash-cell">
                          <span className="dash-cell__main dash-trunc" title={order.customerName}>
                            {order.customerName}
                          </span>
                          <span className="dash-cell__sub">
                            <PhoneContact phone={order.phone} name={order.customerName} />
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="dash-cell">
                          <span className="dash-cell__main dash-trunc" title={itemsTitle}>
                            {order.items[0]
                              ? `${order.items[0].name} × ${order.items[0].quantity}`
                              : "—"}
                            {order.items.length > 1 ? ` +${order.items.length - 1} more` : ""}
                          </span>
                          <span
                            className="dash-cell__sub dash-trunc"
                            title={
                              fulfilment + (order.deliveryAddress ? ` · ${order.deliveryAddress}` : "")
                            }
                          >
                            {fulfilment}
                            {order.deliveryAddress ? ` · ${order.deliveryAddress}` : ""}
                          </span>
                        </div>
                      </td>
                      <td className="dash-num">
                        <div className="dash-cell dash-cell--end">
                          <span className="dash-cell__main">{formatUGX(order.total)}</span>
                          {order.paymentStatus && (
                            <span className="dash-cell__sub">
                              {paymentStatusLabels[order.paymentStatus] ?? order.paymentStatus}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="dash-status">
                          <span className={`badge badge--${order.status}`}>
                            {orderStatusLabels[order.status]}
                          </span>
                          {busy === order.id ? (
                            <span className="dash-cell__sub">Saving…</span>
                          ) : nextStatusesForOrder.length > 0 ? (
                            <select
                              className="status-select"
                              value={order.status}
                              aria-label={`Update status for ${order.customerName}`}
                              onChange={(e) =>
                                updateStatus(order.id, e.target.value as OrderStatus)
                              }
                            >
                              <option value={order.status}>
                                {orderStatusLabels[order.status]}
                              </option>
                              {nextStatusesForOrder.map((status) => (
                                <option key={status} value={status}>
                                  {orderStatusLabels[status]}
                                </option>
                              ))}
                            </select>
                          ) : null}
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
