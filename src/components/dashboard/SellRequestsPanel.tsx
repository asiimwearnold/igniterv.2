"use client";

import Link from "next/link";
import PhoneContact from "./PhoneContact";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { SellRequest, SellRequestStatus } from "@/lib/types";
import { sellPaymentOptionLabels, sellRequestStatusLabels } from "@/lib/types";
import { formatRate, formatUGX } from "@/lib/pricing";
import { listingHref } from "@/lib/slug";
import {
  INSPECTION_STANDARD,
  evaluateInspection,
} from "@/lib/inspection-standard";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";
import InspectionFields, {
  inspectionInputFromForm,
} from "./InspectionFields";
import BottomSheet from "@/components/shell/BottomSheet";

export default function SellRequestsPanel() {
  const [requests, setRequests] = useState<SellRequest[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [inspecting, setInspecting] = useState<SellRequest | null>(null);
  const [filter, setFilter] = useState<SellRequestStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/sell-requests");
    if (res.ok) setRequests(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/sell-requests")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load sell requests.");
        return res.json() as Promise<SellRequest[]>;
      })
      .then((data) => {
        if (active) {
          setRequests(data);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load sell requests.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function act(
    id: string,
    action: "publish" | "reject" | "unpublish" | "close",
  ) {
    setBusy(id);
    setMsg("");
    const res = await fetch("/api/dashboard/sell-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setMsg(
        action === "publish"
          ? "Listing approved and published to the marketplace."
          : action === "unpublish"
            ? "Listing unpublished: it is no longer visible on the marketplace."
            : action === "close"
              ? "Swap request marked handled."
              : "Sell request rejected.",
      );
      setMsgType("ok");
      load();
    } else {
      setMsg(json.error ?? "Action failed.");
      setMsgType("err");
    }
  }

  async function publishWithInspection(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!inspecting) return;
    const data = new FormData(e.currentTarget);
    const inspection = inspectionInputFromForm(data);
    setBusy(inspecting.id);
    setMsg("");
    const res = await fetch("/api/dashboard/sell-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: inspecting.id, action: "publish", inspection }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setMsg(
        `Listing passed inspection (${json.evaluation?.score ?? "â€”"}/100) and was published to the marketplace.`,
      );
      setMsgType("ok");
      setInspecting(null);
      load();
    } else {
      setMsg(json.error ?? "Action failed.");
      setMsgType("err");
    }
  }

  async function remove(id: string, name: string) {
    if (!confirm(`Delete the sell request for "${name}"? This cannot be undone.`)) {
      return;
    }
    setBusy(id);
    const res = await fetch(`/api/dashboard/sell-requests?id=${id}`, {
      method: "DELETE",
    });
    setBusy(null);
    if (res.ok) {
      setMsg("Sell request deleted.");
      setMsgType("ok");
      load();
    } else {
      setMsg("Delete failed.");
      setMsgType("err");
    }
  }

  const statusCount = (s: SellRequestStatus | "all") =>
    s === "all" ? requests.length : requests.filter((r) => r.status === s).length;
  const filtered = filter === "all" ? requests : requests.filter((r) => r.status === filter);
  const tiles: { key: SellRequestStatus | "all"; label: string }[] = [
    { key: "all", label: "All requests" },
    { key: "pending", label: "Pending review" },
    { key: "published", label: "Published" },
    { key: "rejected", label: "Rejected" },
    { key: "unpublished", label: "Unpublished" },
  ];

  return (
    <>
      <PageHead
        title="Sell requests"
        sub="Review community submissions: approve to publish them straight to the marketplace"
      />

      <KpiStrip
        label="Filter sell requests"
        items={tiles.map((t) => ({
          key: t.key,
          label: t.label,
          value: statusCount(t.key),
          active: filter === t.key,
          onSelect: () => setFilter(t.key),
        }))}
      />

      {msg && !inspecting && (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginBottom: "1rem", marginTop: 0 }}
        >
          {msg}
        </p>
      )}

      {/* Publishing drawer: the inspection checklist runs before the listing goes live */}
      <BottomSheet
        variant="drawer"
        open={inspecting !== null}
        onClose={() => setInspecting(null)}
        title={inspecting ? `Inspection before publishing: ${inspecting.name}` : "Inspection"}
        footer={
          <>
            <button
              type="button"
              className="sheet-foot__btn sheet-foot__btn--ghost"
              onClick={() => setInspecting(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="sell-publish-form"
              className="btn-primary sheet-foot__btn"
              disabled={busy === inspecting?.id}
            >
              {busy === inspecting?.id ? "Publishingâ€¦" : "Publish listing"}
            </button>
          </>
        }
      >
        {inspecting && (
          <form id="sell-publish-form" onSubmit={publishWithInspection} className="cars-edit-form">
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
              Seller: {inspecting.sellerName} Â· {inspecting.condition}
              {inspecting.year ? ` Â· ${inspecting.year}` : ""}. A seller-submitted car
              can only be published when the checklist meets the Ignite RV standard
              (at least {INSPECTION_STANDARD.minScore}/100 and every critical check
              passing).
            </p>
            <div className="cars-edit-grid">
              <InspectionFields key={inspecting.id} />
            </div>
          </form>
        )}
      </BottomSheet>

      <Panel
        title="Sell requests"
        meta={loading ? "Loadingâ€¦" : `${filtered.length} shown`}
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
              requests.length === 0
                ? "No sell requests yet. Submissions from the /sell page appear here."
                : "No sell requests match this filter."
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
                <th>Seller</th>
                <th>Item</th>
                <th className="dash-num">Asking price</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const kindLabel =
                  r.kind === "car" ? "Car" : r.kind === "swap" ? "Car swap" : "Parts";
                const meta = [
                  kindLabel,
                  r.category,
                  r.condition,
                  r.year ? String(r.year) : "",
                  r.kind === "equipment" && (r.vehicleMake || r.vehicleModel)
                    ? `Fits ${[r.vehicleMake, r.vehicleModel].filter(Boolean).join(" ")}`
                    : "",
                  r.kind === "equipment" && r.yearFrom
                    ? `(${r.yearFrom}${r.yearTo ? `â€“${r.yearTo}` : "+"})`
                    : "",
                ]
                  .filter(Boolean)
                  .join(" Â· ");
                const extras = [
                  r.openToRent && r.dailyRate
                    ? `Open to rent: ${formatRate(r.dailyRate)}`
                    : "",
                  r.kind === "swap" && r.swapFor
                    ? `Swap for: ${r.swapFor}${
                        r.swapBudget ? ` Â· plus ${formatUGX(r.swapBudget)} on top` : ""
                      }`
                    : "",
                  r.paymentOptions && r.paymentOptions.length > 0
                    ? `Payment: ${r.paymentOptions
                        .map((p) => sellPaymentOptionLabels[p] ?? p)
                        .join(", ")}`
                    : "",
                ]
                  .filter(Boolean)
                  .join(" Â· ");
                return (
                <tr key={r.id}>
                  <td>
                    <span className="dash-cell__sub">
                      {new Date(r.createdAt).toLocaleDateString("en-UG", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <span className="dash-cell__main dash-trunc" title={r.sellerName}>
                        {r.sellerName}
                      </span>
                      <span
                        className="dash-cell__sub dash-trunc"
                        title={[r.phone, r.email].filter(Boolean).join(" Â· ")}
                      >
                        <PhoneContact phone={r.phone} name={r.sellerName} />
                        {r.email ? ` Â· ${r.email}` : ""}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <span
                        className="dash-cell__main dash-trunc"
                        title={[r.name, r.description ?? ""].filter(Boolean).join("\n")}
                      >
                        {r.name}
                      </span>
                      <span className="dash-cell__sub dash-trunc" title={meta}>
                        {meta}
                      </span>
                      {extras && (
                        <span className="dash-cell__sub dash-trunc" title={extras}>
                          {extras}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="dash-num">
                    <span className="dash-cell__main">{r.price}</span>
                  </td>
                  <td>
                    <div className="dash-status">
                      <span className={`badge badge--${r.status}`}>
                        {sellRequestStatusLabels[r.status]}
                      </span>
                      {r.inspection && (
                        <span
                          className="dash-cell__sub"
                          style={{
                            color: evaluateInspection(r.inspection).ok ? "#7ee2a0" : "#f0b429",
                          }}
                        >
                          {evaluateInspection(r.inspection).score}/100
                        </span>
                      )}
                      {r.status === "published" && r.publishedId && (
                        <Link
                          href={listingHref(r.name, r.publishedId)}
                          className="service-link"
                        >
                          Listing â†’
                        </Link>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="dash-actions">
                      {r.status !== "published" && r.kind !== "swap" && (
                        <button
                          type="button"
                          className="upload-btn upload-btn--ok"
                          disabled={busy === r.id}
                          onClick={() => {
                            setMsg("");
                            if (r.kind === "car") setInspecting(r);
                            else act(r.id, "publish");
                          }}
                        >
                          {busy === r.id
                            ? "Workingâ€¦"
                            : r.kind === "car"
                              ? "Inspect & publish"
                              : "Approve & publish"}
                        </button>
                      )}
                      {r.kind === "swap" && r.status === "pending" && (
                        <button
                          type="button"
                          className="upload-btn upload-btn--ok"
                          disabled={busy === r.id}
                          onClick={() => act(r.id, "close")}
                        >
                          {busy === r.id ? "Workingâ€¦" : "Mark handled"}
                        </button>
                      )}
                      {r.status === "published" && (
                        <button
                          type="button"
                          className="upload-btn"
                          disabled={busy === r.id}
                          onClick={() => act(r.id, "unpublish")}
                        >
                          Unpublish
                        </button>
                      )}
                      {r.status === "pending" && (
                        <button
                          type="button"
                          className="upload-btn"
                          disabled={busy === r.id}
                          onClick={() => act(r.id, "reject")}
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        className="upload-btn upload-btn--danger"
                        disabled={busy === r.id}
                        onClick={() => remove(r.id, r.name)}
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
