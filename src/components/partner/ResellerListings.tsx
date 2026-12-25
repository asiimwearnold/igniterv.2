"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { uploadSellPhoto } from "@/lib/image-resize";
import { formatUGX } from "@/lib/pricing";
import { listingHref } from "@/lib/slug";
import type { EquipmentCategory, SellRequest } from "@/lib/types";
import { equipmentCategoryLabels, sellRequestStatusLabels } from "@/lib/types";
import ExcelImport from "@/components/shell/ExcelImport";

const CATEGORIES = Object.keys(equipmentCategoryLabels) as EquipmentCategory[];

export default function ResellerListings() {
  const [listings, setListings] = useState<SellRequest[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState<{
    id: string;
    price: string;
    stock: string;
  } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/partner/listings");
    if (!res.ok) return;
    const json = await res.json().catch(() => []);
    setListings(Array.isArray(json) ? json : []);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/partner/listings")
      .then((res) => (res.ok ? res.json() : []))
      .then((json: SellRequest[]) => {
        if (active) setListings(Array.isArray(json) ? json : []);
      })
      .catch(() => {
        if (active) setListings([]);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handlePhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []).slice(0, 6 - photos.length);
    e.target.value = "";
    if (picked.length === 0) return;
    setUploading(true);
    setMsg(null);
    try {
      const urls: string[] = [];
      for (const file of picked) {
        urls.push(await uploadSellPhoto(file));
      }
      setPhotos((prev) => [...prev, ...urls].slice(0, 6));
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Photo upload failed.",
      });
    } finally {
      setUploading(false);
    }
  }

  async function submitListing(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const priceValue = Number(String(data.get("priceValue") || "").trim());
    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      setMsg({ ok: false, text: "Enter a valid price in UGX." });
      return;
    }
    const stockRaw = String(data.get("stock") || "").trim();
    const stock = stockRaw ? Number(stockRaw) : undefined;
    setBusy("new");
    setMsg(null);
    const res = await fetch("/api/partner/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: String(data.get("name") || "").trim(),
        category: String(data.get("category") || ""),
        condition: String(data.get("condition") || "new"),
        priceValue,
        stock: stock && stock > 0 ? stock : undefined,
        brand: String(data.get("brand") || "").trim(),
        partNumber: String(data.get("partNumber") || "").trim(),
        vehicleMake: String(data.get("vehicleMake") || "").trim(),
        vehicleModel: String(data.get("vehicleModel") || "").trim(),
        description: String(data.get("description") || "").trim(),
        imageUrls: photos.length ? photos : undefined,
      }),
    });
    setBusy(null);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({
        ok: false,
        text: typeof json.error === "string" ? json.error : "Could not submit the listing.",
      });
      return;
    }
    setListings((prev) => [json.request as SellRequest, ...(prev ?? [])]);
    form.reset();
    setPhotos([]);
    setShowForm(false);
    setMsg({ ok: true, text: "Listing submitted — our team reviews and publishes it to the store." });
  }

  async function act(id: string, action: "unpublish" | "delete") {
    if (action === "delete" && !window.confirm("Delete this listing?")) return;
    setBusy(id);
    setMsg(null);
    const res = await fetch("/api/partner/listings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    setBusy(null);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({
        ok: false,
        text: typeof json.error === "string" ? json.error : "Could not update the listing.",
      });
      return;
    }
    await load();
    setMsg({
      ok: true,
      text: action === "delete" ? "Listing deleted." : "Listing taken offline.",
    });
  }

  async function saveEdit() {
    if (!editing) return;
    const priceValue = Number(editing.price);
    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      setMsg({ ok: false, text: "Enter a valid price in UGX." });
      return;
    }
    const stock = editing.stock.trim() === "" ? undefined : Number(editing.stock);
    setBusy(editing.id);
    setMsg(null);
    const res = await fetch("/api/partner/listings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: editing.id, action: "update", priceValue, stock }),
    });
    setBusy(null);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({
        ok: false,
        text: typeof json.error === "string" ? json.error : "Could not save changes.",
      });
      return;
    }
    await load();
    setEditing(null);
    setMsg({ ok: true, text: "Listing updated." });
  }

  return (
    <div className="garage-panel">
      {msg && (
        <p className={msg.ok ? "partner-ok" : "sell-form-error"} role="status">
          {msg.text}
        </p>
      )}

      {!showForm && (
        <>
          <ExcelImport
            endpoint="/api/partner/listings/import"
            templateUrl="/templates/reseller-inventory.xlsx"
            onDone={load}
          />
          <button
            type="button"
            className="btn-primary"
            style={{ marginBottom: "1rem" }}
            onClick={() => {
              setShowForm(true);
              setMsg(null);
            }}
          >
            + Add a part or accessory
          </button>
        </>
      )}

      {showForm && (
        <form ref={formRef} className="sell-form-card" onSubmit={submitListing}>
          <h3 className="mech-form-title">New listing</h3>
          <p className="sell-note" style={{ marginTop: 0 }}>
            Parts go live in the store after a quick check by our team. Commission is
            deducted from each sale; your payout is scheduled when the order completes.
          </p>
          <div className="sell-form-grid">
            <label className="sell-field">
              <span>Item name</span>
              <input name="name" required minLength={2} placeholder="e.g. Toyota RAV4 LED headlight — left" />
            </label>
            <label className="sell-field">
              <span>Category</span>
              <select name="category" defaultValue="lighting" required>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {equipmentCategoryLabels[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="sell-field">
              <span>Condition</span>
              <select name="condition" defaultValue="new">
                <option value="new">Brand new</option>
                <option value="used">Used</option>
              </select>
            </label>
            <label className="sell-field">
              <span>Price (UGX)</span>
              <input name="priceValue" type="number" min={1} step={1000} required placeholder="e.g. 480000" />
            </label>
            <label className="sell-field">
              <span>Stock</span>
              <input name="stock" type="number" min={1} max={500} defaultValue={1} />
            </label>
            <label className="sell-field">
              <span>Brand (optional)</span>
              <input name="brand" placeholder="e.g. Denso" />
            </label>
            <label className="sell-field">
              <span>Part number (optional)</span>
              <input name="partNumber" placeholder="e.g. 81110-42A90" />
            </label>
            <label className="sell-field">
              <span>Fits make (optional)</span>
              <input name="vehicleMake" placeholder="e.g. Toyota" />
            </label>
            <label className="sell-field">
              <span>Fits model (optional)</span>
              <input name="vehicleModel" placeholder="e.g. RAV4" />
            </label>
            <label className="sell-field sell-field--full">
              <span>Description (optional)</span>
              <textarea name="description" rows={3} placeholder="Fitment notes, warranty, condition details…" />
            </label>
            <div className="sell-field sell-field--full">
              <span>Photos (optional, up to 6)</span>
              <div className="sell-photos">
                {photos.map((url) => (
                  <div key={url} className="sell-photo">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Listing photo" className="sell-photo__img" />
                    <button
                      type="button"
                      className="sell-photo__remove"
                      aria-label="Remove photo"
                      onClick={() => setPhotos((prev) => prev.filter((p) => p !== url))}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotos}
                disabled={uploading || photos.length >= 6}
              />
              {uploading && <span className="sell-note">Uploading…</span>}
            </div>
          </div>
          <div className="sell-form-actions">
            <button type="submit" className="btn-primary" disabled={busy === "new" || uploading}>
              {busy === "new" ? "Submitting…" : "Submit listing"}
            </button>
            <button
              type="button"
              className="btn-outline"
              disabled={busy === "new" || uploading}
              onClick={() => {
                setShowForm(false);
                setPhotos([]);
                setMsg(null);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {listings === null ? (
        <p className="mp-empty">Loading your listings…</p>
      ) : listings.length === 0 && !showForm ? (
        <div className="mp-empty">
          <p>No listings yet. Add your first part to start selling.</p>
        </div>
      ) : (
        listings.map((r) => {
          const isEditing = editing?.id === r.id;
          return (
            <article key={r.id} className="garage-card" style={{ marginBottom: "0.75rem" }}>
              <div className="garage-card__main">
                <span className="garage-card__kind">
                  {equipmentCategoryLabels[r.category as EquipmentCategory] ?? r.category} ·{" "}
                  {r.condition === "new" ? "New" : "Used"} · {formatUGX(r.priceValue)}
                  {typeof r.stock === "number" ? ` · ${r.stock} in stock` : ""}
                </span>
                <h3>{r.name}</h3>
                {r.description && <p>{r.description}</p>}
                {r.reviewNote && <p>Review note: {r.reviewNote}</p>}
                {isEditing ? (
                  <div className="sell-form-grid" style={{ marginTop: "0.5rem" }}>
                    <label className="sell-field">
                      <span>Price (UGX)</span>
                      <input
                        type="number"
                        min={1}
                        value={editing.price}
                        onChange={(e) => setEditing({ ...editing, price: e.target.value })}
                      />
                    </label>
                    <label className="sell-field">
                      <span>Stock</span>
                      <input
                        type="number"
                        min={0}
                        value={editing.stock}
                        onChange={(e) => setEditing({ ...editing, stock: e.target.value })}
                      />
                    </label>
                  </div>
                ) : null}
              </div>
              <div className="garage-card__side">
                <span className={`status-badge status-badge--${r.status}`}>
                  {sellRequestStatusLabels[r.status]}
                </span>
                {r.status === "published" && r.publishedId && (
                  <Link href={listingHref(r.name, r.publishedId)} className="service-link">
                    View live listing ↗
                  </Link>
                )}
                {isEditing ? (
                  <>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busy === r.id}
                      onClick={saveEdit}
                    >
                      {busy === r.id ? "Saving…" : "Save"}
                    </button>
                    <button
                      type="button"
                      className="inv-clear-btn"
                      onClick={() => setEditing(null)}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="inv-clear-btn"
                      onClick={() =>
                        setEditing({
                          id: r.id,
                          price: String(r.priceValue),
                          stock: String(r.stock ?? 1),
                        })
                      }
                    >
                      Edit price
                    </button>
                    {r.status === "published" ? (
                      <button
                        type="button"
                        className="inv-clear-btn"
                        disabled={busy === r.id}
                        onClick={() => act(r.id, "unpublish")}
                      >
                        Unpublish
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="inv-clear-btn"
                        disabled={busy === r.id}
                        onClick={() => act(r.id, "delete")}
                      >
                        Delete
                      </button>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}

