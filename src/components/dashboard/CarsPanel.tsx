"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { CarRecord } from "@/lib/types";

type EditingCar = Partial<CarRecord> & { id: string };

export default function CarsPanel() {
  const [cars, setCars] = useState<CarRecord[]>([]);
  const [uploading, setUploading] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditingCar | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/cars");
    if (res.ok) setCars(await res.json());
  }, []);

  useEffect(() => { load(); }, [load]);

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
    setSaving(true);
    setMsg("");

    const data = new FormData(e.currentTarget);

    const payload = {
      ...editing,
      name: String(data.get("name") || editing.name),
      subtitle: String(data.get("subtitle") || editing.subtitle || ""),
      price: String(data.get("price") || editing.price),
      priceValue: Number(data.get("priceValue") || editing.priceValue),
      year: data.get("year") ? Number(data.get("year")) : editing.year,
      color: String(data.get("color") || editing.color || ""),
      mileage: String(data.get("mileage") || editing.mileage || ""),
      description: String(data.get("description") || editing.description || ""),
      videoUrl: String(data.get("videoUrl") || editing.videoUrl || ""),
      highlights: String(data.get("highlights") || "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      available: data.get("available") === "true",
      featured: data.get("featured") === "true",
    };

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
      const json = await res.json();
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
      <div className="dashboard-page-title">
        <h2>Vehicle Inventory</h2>
        <p>Manage listings — edit details, upload photos, add video links</p>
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
            <h3>Editing: {editing.name}</h3>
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
                <span>Price (display)</span>
                <input name="price" defaultValue={editing.price} required placeholder="UGX 85,000,000" />
              </label>
              <label className="cars-edit-field">
                <span>Price value (number, for filters)</span>
                <input name="priceValue" type="number" defaultValue={editing.priceValue} required />
              </label>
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

      <div className="cars-admin-grid">
        {cars.map((car) => (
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
