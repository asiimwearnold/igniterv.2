"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { EquipmentRecord } from "@/lib/types";
import { equipmentCategoryLabels } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import { equipmentFitment, formatImportDate } from "@/lib/equipment";
import ExcelImport from "@/components/shell/ExcelImport";

type EditingEquipment = Partial<EquipmentRecord> & { id: string };

const DEFAULT_IMAGE = "/uploads/equipment/part-generic.svg";

export default function EquipmentPanel() {
  const [items, setItems] = useState<EquipmentRecord[]>([]);
  const [uploading, setUploading] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditingEquipment | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/equipment");
    if (res.ok) setItems(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/equipment")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: EquipmentRecord[]) => {
        if (active) setItems(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function addNew() {
    setEditing({
      id: `eq-${Date.now().toString(36)}`,
      name: "",
      subtitle: "",
      category: "exterior",
      condition: "new",
      price: "",
      priceValue: 0,
      specs: [],
      imageUrl: DEFAULT_IMAGE,
      available: true,
      featured: false,
      stock: 1,
    });
    setMsg("");
  }

  async function handleUpload(itemId: string, file: File) {
    setUploading(itemId);
    const form = new FormData();
    form.append("file", file);
    form.append("itemId", itemId);
    const res = await fetch("/api/dashboard/equipment/upload", {
      method: "POST",
      body: form,
    });
    setUploading(null);
    if (res.ok) {
      setMsg("Photo uploaded.");
      setMsgType("ok");
      load();
    } else {
      const json = await res.json().catch(() => ({}));
      setMsg(json.error ?? "Upload failed.");
      setMsgType("err");
    }
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    setMsg("");

    const data = new FormData(e.currentTarget);
    const priceValue = Number(data.get("priceValue"));
    const priceInput = String(data.get("price") || "").trim();
    const stockRaw = String(data.get("stock") || "").trim();
    const yearFromRaw = String(data.get("yearFrom") || "").trim();
    const yearToRaw = String(data.get("yearTo") || "").trim();
    const specs = String(data.get("specs") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (!String(data.get("name") || "").trim()) {
      setMsg("Name is required.");
      setMsgType("err");
      return;
    }
    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      setMsg("Price value must be a positive number.");
      setMsgType("err");
      return;
    }
    if (specs.length === 0) {
      setMsg("Add at least one spec (comma separated) — e.g. 265/65 R17, Set of 4.");
      setMsgType("err");
      return;
    }
    if (yearFromRaw && yearToRaw && Number(yearToRaw) < Number(yearFromRaw)) {
      setMsg("Year to must be on or after Year from.");
      setMsgType("err");
      return;
    }

    const text = (key: string) => String(data.get(key) || "").trim() || undefined;

    const payload = {
      id: editing.id,
      name: String(data.get("name") || "").trim(),
      subtitle: String(data.get("subtitle") || "").trim(),
      category: String(data.get("category") || "exterior"),
      condition: String(data.get("condition") || "new"),
      brand: text("brand"),
      partNumber: text("partNumber"),
      vehicleType: text("vehicleType"),
      vehicleMake: text("vehicleMake"),
      vehicleModel: text("vehicleModel"),
      yearFrom: yearFromRaw ? Number(yearFromRaw) : undefined,
      yearTo: yearToRaw ? Number(yearToRaw) : undefined,
      importDate: text("importDate"),
      countryOfOrigin: text("countryOfOrigin"),
      warranty: text("warranty"),
      fitmentNotes: text("fitmentNotes"),
      price: priceInput || formatUGX(priceValue),
      priceValue,
      specs,
      imageUrl: String(data.get("imageUrl") || editing.imageUrl || DEFAULT_IMAGE).trim(),
      description: String(data.get("description") || "").trim() || undefined,
      highlights: String(data.get("highlights") || "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      stock: stockRaw ? Number(stockRaw) : undefined,
      available: data.get("available") === "true",
      featured: data.get("featured") === "true",
    };

    setSaving(true);
    const res = await fetch("/api/dashboard/equipment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) {
      setMsg("Equipment saved.");
      setMsgType("ok");
      setEditing(null);
      load();
    } else {
      const json = await res.json().catch(() => ({}));
      setMsg(json.error ?? "Save failed.");
      setMsgType("err");
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}" from equipment? This cannot be undone.`)) return;
    const res = await fetch(`/api/dashboard/equipment?id=${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMsg(`"${name}" removed from equipment.`);
      setMsgType("ok");
      load();
    }
  }

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "1rem",
          flexWrap: "wrap",
        }}
      >
        <div className="dashboard-page-title">
          <h2>Car Equipment</h2>
          <p>
            Manage parts &amp; accessories — category, vehicle fitment, import
            batch, price and stock
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={addNew}>
          + Add equipment
        </button>
        <ExcelImport
          endpoint="/api/dashboard/equipment/import"
          templateUrl="/templates/equipment-store.xlsx"
          label="Import parts (Excel)"
          onDone={load}
        />
      </div>

      {msg && (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginBottom: "1rem" }}
        >
          {msg}
        </p>
      )}

      {editing && (
        <div className="cars-edit-drawer">
          <div className="cars-edit-drawer__header">
            <h3>{editing.name ? `Editing: ${editing.name}` : "New equipment"}</h3>
            <button
              type="button"
              className="dashboard-logout"
              onClick={() => setEditing(null)}
            >
              Cancel
            </button>
          </div>
          <form onSubmit={handleSave} className="cars-edit-form">
            <div className="cars-edit-grid">
              <label className="cars-edit-field">
                <span>Name</span>
                <input
                  name="name"
                  defaultValue={editing.name ?? ""}
                  placeholder="e.g. LED Headlight Assembly — Left"
                  required
                />
              </label>
              <label className="cars-edit-field">
                <span>Subtitle</span>
                <input
                  name="subtitle"
                  defaultValue={editing.subtitle ?? ""}
                  placeholder="e.g. Projector LED · Plug-and-play"
                />
              </label>
              <label className="cars-edit-field">
                <span>Category</span>
                <select name="category" defaultValue={editing.category ?? "exterior"}>
                  {Object.entries(equipmentCategoryLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cars-edit-field">
                <span>Condition</span>
                <select name="condition" defaultValue={editing.condition ?? "new"}>
                  <option value="new">New</option>
                  <option value="used">Used</option>
                </select>
              </label>
              <label className="cars-edit-field">
                <span>Brand</span>
                <input
                  name="brand"
                  defaultValue={editing.brand ?? ""}
                  placeholder="e.g. Denso, Valeo, Bridgestone"
                />
              </label>
              <label className="cars-edit-field">
                <span>Part number</span>
                <input
                  name="partNumber"
                  defaultValue={editing.partNumber ?? ""}
                  placeholder="e.g. TOY-81150-02A70"
                />
              </label>
              <label className="cars-edit-field">
                <span>Vehicle type</span>
                <input
                  name="vehicleType"
                  defaultValue={editing.vehicleType ?? ""}
                  placeholder="SUV, Sedan, Pickup or Universal"
                />
              </label>
              <label className="cars-edit-field">
                <span>Car make</span>
                <input
                  name="vehicleMake"
                  defaultValue={editing.vehicleMake ?? ""}
                  placeholder="e.g. Toyota"
                />
              </label>
              <label className="cars-edit-field">
                <span>Car model</span>
                <input
                  name="vehicleModel"
                  defaultValue={editing.vehicleModel ?? ""}
                  placeholder="e.g. RAV4"
                />
              </label>
              <label className="cars-edit-field">
                <span>Year from</span>
                <input
                  name="yearFrom"
                  type="number"
                  min={1980}
                  max={2030}
                  defaultValue={editing.yearFrom ?? undefined}
                  placeholder="e.g. 2016"
                />
              </label>
              <label className="cars-edit-field">
                <span>Year to</span>
                <input
                  name="yearTo"
                  type="number"
                  min={1980}
                  max={2030}
                  defaultValue={editing.yearTo ?? undefined}
                  placeholder="e.g. 2021"
                />
              </label>
              <label className="cars-edit-field">
                <span>Import date</span>
                <input
                  name="importDate"
                  type="date"
                  defaultValue={editing.importDate ?? ""}
                />
              </label>
              <label className="cars-edit-field">
                <span>Country of origin</span>
                <input
                  name="countryOfOrigin"
                  defaultValue={editing.countryOfOrigin ?? ""}
                  placeholder="e.g. Japan"
                />
              </label>
              <label className="cars-edit-field">
                <span>Warranty</span>
                <input
                  name="warranty"
                  defaultValue={editing.warranty ?? ""}
                  placeholder="e.g. 6 months"
                />
              </label>
              <label className="cars-edit-field">
                <span>Price (display)</span>
                <input
                  name="price"
                  defaultValue={editing.price ?? ""}
                  placeholder="Auto from price value if blank"
                />
              </label>
              <label className="cars-edit-field">
                <span>Price value (UGX)</span>
                <input
                  name="priceValue"
                  type="number"
                  defaultValue={editing.priceValue || undefined}
                  placeholder="480000"
                  required
                />
              </label>
              <label className="cars-edit-field">
                <span>Stock quantity</span>
                <input
                  name="stock"
                  type="number"
                  min={0}
                  defaultValue={editing.stock ?? undefined}
                  placeholder="e.g. 6"
                />
              </label>
              <label className="cars-edit-field">
                <span>Image URL</span>
                <input
                  name="imageUrl"
                  defaultValue={editing.imageUrl ?? DEFAULT_IMAGE}
                  placeholder="/uploads/equipment/headlight.svg"
                />
              </label>
              <label className="cars-edit-field cars-edit-field--full">
                <span>Fitment notes</span>
                <input
                  name="fitmentNotes"
                  defaultValue={editing.fitmentNotes ?? ""}
                  placeholder="e.g. Also fits Corolla Altis / GLi 2014–2019"
                />
              </label>
              <label className="cars-edit-field cars-edit-field--full">
                <span>Specs (comma separated)</span>
                <input
                  name="specs"
                  defaultValue={(editing.specs ?? []).join(", ")}
                  placeholder="Left (driver) side, Projector LED 6000K, Plug-and-play harness"
                />
              </label>
              <label className="cars-edit-field cars-edit-field--full">
                <span>Description</span>
                <textarea
                  name="description"
                  rows={4}
                  defaultValue={editing.description ?? ""}
                  placeholder="Description shown on the listing page…"
                />
              </label>
              <label className="cars-edit-field cars-edit-field--full">
                <span>Highlights (one per line)</span>
                <textarea
                  name="highlights"
                  rows={4}
                  defaultValue={(editing.highlights ?? []).join("\n")}
                  placeholder={"Plug-and-play fitment\n6-month warranty"}
                />
              </label>
              <label className="cars-edit-field">
                <span>Available?</span>
                <select
                  name="available"
                  defaultValue={editing.available === false ? "false" : "true"}
                >
                  <option value="true">Yes — available</option>
                  <option value="false">No — hidden / out of stock</option>
                </select>
              </label>
              <label className="cars-edit-field">
                <span>Featured?</span>
                <select name="featured" defaultValue={editing.featured ? "true" : "false"}>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              </label>
            </div>
            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? "Saving…" : "Save equipment"}
              </button>
              <button
                type="button"
                className="dashboard-logout"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="dashboard-search">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search parts by name, fitment, brand…"
          aria-label="Search equipment"
        />
      </div>

      <div className="cars-admin-grid">
        {items
          .filter((item) => {
            const q = query.trim().toLowerCase();
            return (
              !q ||
              `${item.name} ${item.subtitle} ${item.brand ?? ""}`.toLowerCase().includes(q)
            );
          })
          .map((item) => (
          <article key={item.id} className="cars-admin-card">
            <div className="cars-admin-card__img">
              <Image
                src={item.imageUrl}
                alt={item.name}
                fill
                sizes="280px"
                className="car-img__photo"
              />
              {item.available === false && (
                <div className="cars-admin-sold-badge">Unavailable</div>
              )}
            </div>
            <div className="cars-admin-card__body">
              <h3>{item.name}</h3>
              <p className="cars-admin-price">{item.price}</p>
              <p className="cars-admin-meta">
                {equipmentCategoryLabels[item.category]} ·{" "}
                {item.condition === "new" ? "New" : "Used"}
                {typeof item.stock === "number" ? ` · Stock ${item.stock}` : ""}
              </p>
              <p className="cars-admin-meta">
                Fits {equipmentFitment(item) || "—"}
                {item.importDate
                  ? ` · Imported ${formatImportDate(item.importDate)}`
                  : ""}
              </p>
              <div className="cars-admin-actions">
                <label className="upload-btn">
                  {uploading === item.id ? "Uploading…" : "Upload photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    disabled={uploading === item.id}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(item.id, f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="upload-btn"
                  onClick={() => {
                    setEditing(item);
                    setMsg("");
                  }}
                >
                  Edit details
                </button>
                <button
                  type="button"
                  className="upload-btn upload-btn--danger"
                  onClick={() => handleDelete(item.id, item.name)}
                >
                  Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  );

}
