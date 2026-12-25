"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { CarRecord } from "@/lib/types";
import { formatRate } from "@/lib/pricing";
import InspectionFields, { buildInspectionFromForm } from "./InspectionFields";
import ExcelImport from "@/components/shell/ExcelImport";

type EditingCar = Partial<CarRecord> & { id: string };

const DEFAULT_CAR_IMAGE =
  "/uploads/seed/1502877338535-766e1452684a.jpg";

export default function CarsPanel() {
  const [cars, setCars] = useState<CarRecord[]>([]);
  const [uploading, setUploading] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditingCar | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/cars");
    if (res.ok) setCars(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/cars")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: CarRecord[]) => {
        if (active) setCars(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function addNew() {
    setEditing({
      id: `car-${Date.now().toString(36)}`,
      name: "",
      subtitle: "",
      price: "",
      priceValue: 0,
      specs: [],
      condition: "new",
      category: "suv",
      imageUrl: DEFAULT_CAR_IMAGE,
      listingMode: "sale",
      available: true,
      featured: false,
    });
    setMsg("");
  }

  async function handleUpload(carId: string, file: File) {
    setUploading(carId);
    const form = new FormData();
    form.append("file", file);
    form.append("carId", carId);
    await fetch("/api/dashboard/cars/upload", { method: "POST", body: form });
    await load();
    setUploading(null);
  }

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    setMsg("");

    const data = new FormData(e.currentTarget);
    const priceValue = Number(data.get("priceValue") || editing.priceValue);
    const specs = String(data.get("specs") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const dailyRaw = String(data.get("dailyRate") || "").trim();
    const weeklyRaw = String(data.get("weeklyRate") || "").trim();
    const depositRaw = String(data.get("rentalDeposit") || "").trim();

    if (!String(data.get("name") || editing.name || "").trim()) {
      setMsg("Name is required.");
      setMsgType("err");
      return;
    }
    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      setMsg("Price value must be a positive number.");
      setMsgType("err");
      return;
    }
    if (specs.length === 0 && (editing.specs?.length ?? 0) === 0) {
      setMsg("Add at least one spec (comma separated) — e.g. 2.5L, 5 Seats, AWD.");
      setMsgType("err");
      return;
    }

    const payload = {
      ...editing,
      name: String(data.get("name") || editing.name),
      subtitle: String(data.get("subtitle") || editing.subtitle || ""),
      price: String(data.get("price") || editing.price),
      priceValue,
      year: data.get("year") ? Number(data.get("year")) : editing.year,
      color: String(data.get("color") || editing.color || ""),
      mileage: String(data.get("mileage") || editing.mileage || ""),
      condition: String(data.get("condition") || editing.condition || "new"),
      category: String(data.get("category") || editing.category || "suv"),
      specs: specs.length > 0 ? specs : editing.specs,
      imageUrl: String(data.get("imageUrl") || editing.imageUrl || DEFAULT_CAR_IMAGE),
      description: String(data.get("description") || editing.description || ""),
      videoUrl: String(data.get("videoUrl") || editing.videoUrl || ""),
      highlights: String(data.get("highlights") || "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      listingMode: String(data.get("listingMode") || editing.listingMode || "sale"),
      dailyRate: dailyRaw ? Number(dailyRaw) : undefined,
      weeklyRate: weeklyRaw ? Number(weeklyRaw) : undefined,
      rentalDeposit: depositRaw ? Number(depositRaw) : undefined,
      inspection: buildInspectionFromForm(data),
      available: data.get("available") === "true",
      featured: data.get("featured") === "true",
    };

    setSaving(true);
    const res = await fetch("/api/dashboard/cars", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setSaving(false);
    if (res.ok) {
      setMsg("Saved successfully.");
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
    if (!confirm(`Delete "${name}" from inventory? This cannot be undone.`)) return;
    const res = await fetch(`/api/dashboard/cars?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setMsg(`"${name}" removed from inventory.`);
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
          <h2>Vehicle Inventory</h2>
          <p>Manage listings — sale &amp; rental pricing, photos, specs and video</p>
        </div>
        <button type="button" className="btn-primary" onClick={addNew}>
          + Add vehicle
        </button>
        <ExcelImport
          endpoint="/api/dashboard/cars/import"
          templateUrl="/templates/fleet-cars.xlsx"
          label="Import fleet (Excel)"
          onDone={load}
        />
      </div>

      {msg && (
        <p className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"} style={{ marginBottom: "1rem" }}>
          {msg}
        </p>
      )}

      {/* Edit drawer */}
      {editing && (
        <div className="cars-edit-drawer">
          <div className="cars-edit-drawer__header">
            <h3>{editing.name ? `Editing: ${editing.name}` : "New vehicle"}</h3>
            <button type="button" className="dashboard-logout" onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
          <form onSubmit={handleSaveEdit} className="cars-edit-form">
            <div className="cars-edit-grid">
              <label className="cars-edit-field">
                <span>Name</span>
                <input name="name" defaultValue={editing.name} required />
              </label>
              <label className="cars-edit-field">
                <span>Subtitle</span>
                <input name="subtitle" defaultValue={editing.subtitle} placeholder="e.g. 2024 · Petrol · Automatic" />
              </label>
              <label className="cars-edit-field">
                <span>Condition</span>
                <select name="condition" defaultValue={editing.condition ?? "new"}>
                  <option value="new">New</option>
                  <option value="used">Used</option>
                </select>
              </label>
              <label className="cars-edit-field">
                <span>Category</span>
                <select name="category" defaultValue={editing.category ?? "suv"}>
                  <option value="suv">SUV</option>
                  <option value="sedan">Sedan</option>
                  <option value="truck">Truck</option>
                </select>
              </label>
              <label className="cars-edit-field cars-edit-field--full">
                <span>Specs (comma separated)</span>
                <input
                  name="specs"
                  defaultValue={(editing.specs ?? []).join(", ")}
                  placeholder="2.5L, 5 Seats, AWD, Auto, Petrol"
                />
              </label>
              <label className="cars-edit-field">
                <span>Price (display)</span>
                <input name="price" defaultValue={editing.price} required placeholder="UGX 85,000,000" />
              </label>
              <label className="cars-edit-field">
                <span>Price value (number, for filters)</span>
                <input name="priceValue" type="number" defaultValue={editing.priceValue || undefined} required />
              </label>
              <label className="cars-edit-field">
                <span>Marketplace listing mode</span>
                <select name="listingMode" defaultValue={editing.listingMode ?? "sale"}>
                  <option value="sale">For sale</option>
                  <option value="rent">For rent</option>
                  <option value="sale_and_rent">Sale &amp; rent</option>
                </select>
              </label>
              <label className="cars-edit-field">
                <span>Daily rental rate (UGX)</span>
                <input
                  name="dailyRate"
                  type="number"
                  defaultValue={editing.dailyRate || undefined}
                  placeholder="e.g. 250000"
                />
              </label>
              <label className="cars-edit-field">
                <span>Weekly rental rate (UGX)</span>
                <input
                  name="weeklyRate"
                  type="number"
                  defaultValue={editing.weeklyRate || undefined}
                  placeholder="e.g. 1500000"
                />
              </label>
              <label className="cars-edit-field">
                <span>Rental deposit (UGX)</span>
                <input
                  name="rentalDeposit"
                  type="number"
                  defaultValue={editing.rentalDeposit || undefined}
                  placeholder="e.g. 500000"
                />
              </label>
              <label className="cars-edit-field">
                <span>Main image URL</span>
                <input
                  name="imageUrl"
                  defaultValue={editing.imageUrl ?? DEFAULT_CAR_IMAGE}
                  placeholder="https://… or /uploads/cars/…"
                />
              </label>
              <InspectionFields key={editing.id} inspection={editing.inspection} />
              <label className="cars-edit-field">
                <span>Year</span>
                <input name="year" type="number" defaultValue={editing.year} placeholder="2024" />
              </label>
              <label className="cars-edit-field">
                <span>Color</span>
                <input name="color" defaultValue={editing.color} placeholder="Pearl White" />
              </label>
              <label className="cars-edit-field">
                <span>Mileage</span>
                <input name="mileage" defaultValue={editing.mileage} placeholder="0 km (Brand New)" />
              </label>
              <label className="cars-edit-field">
                <span>YouTube / Video embed URL</span>
                <input
                  name="videoUrl"
                  defaultValue={editing.videoUrl}
                  placeholder="https://www.youtube.com/embed/VIDEO_ID"
                />
              </label>
              <label className="cars-edit-field cars-edit-field--full">
                <span>Description</span>
                <textarea name="description" rows={4} defaultValue={editing.description} placeholder="Marketing description shown in the car detail modal…" />
              </label>
              <label className="cars-edit-field cars-edit-field--full">
                <span>Highlights (one per line)</span>
                <textarea
                  name="highlights"
                  rows={5}
                  defaultValue={(editing.highlights ?? []).join("\n")}
                  placeholder={"Brand new — full warranty\nAWD for Kampala terrain\nApple CarPlay"}
                />
              </label>
              <label className="cars-edit-field">
                <span>Available?</span>
                <select name="available" defaultValue={editing.available === false ? "false" : "true"}>
                  <option value="true">Yes — available</option>
                  <option value="false">No — sold / reserved</option>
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
                {saving ? "Saving…" : "Save changes"}
              </button>
              <button type="button" className="dashboard-logout" onClick={() => setEditing(null)}>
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
          placeholder="Search inventory by name, model…"
          aria-label="Search inventory"
        />
      </div>

      <div className="cars-admin-grid">
        {cars
          .filter((car) => {
            const q = query.trim().toLowerCase();
            return !q || `${car.name} ${car.subtitle}`.toLowerCase().includes(q);
          })
          .map((car) => (
          <article key={car.id} className="cars-admin-card">
            <div className="cars-admin-card__img">
              <Image
                src={car.imageUrl}
                alt={car.name}
                fill
                sizes="280px"
                className="car-img__photo"
              />
              {car.available === false && (
                <div className="cars-admin-sold-badge">Sold</div>
              )}
            </div>
            <div className="cars-admin-card__body">
              <h3>{car.name}</h3>
              <p className="cars-admin-price">{car.price}</p>
              {car.mileage && <p className="cars-admin-meta">{car.mileage}</p>}
              {car.dailyRate &&
              (car.listingMode === "rent" || car.listingMode === "sale_and_rent") ? (
                <p className="cars-admin-meta cars-admin-meta--video">
                  Rent {formatRate(car.dailyRate)}
                </p>
              ) : null}
              {car.videoUrl && (
                <p className="cars-admin-meta cars-admin-meta--video">▶ Video linked</p>
              )}
              <div className="cars-admin-actions">
                <label className="upload-btn">
                  {uploading === car.id ? "Uploading…" : "Upload photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    disabled={uploading === car.id}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(car.id, f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="upload-btn"
                  onClick={() => setEditing(car)}
                >
                  Edit details
                </button>
                <button
                  type="button"
                  className="upload-btn upload-btn--danger"
                  onClick={() => handleDelete(car.id, car.name)}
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
