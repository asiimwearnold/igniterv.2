"use client";

import { useRef, useState } from "react";

type ImportError = { row: number; column: string; message: string };

export default function ExcelImport({
  endpoint,
  templateUrl,
  label = "Import from Excel",
  onDone,
}: {
  endpoint: string;
  templateUrl: string;
  label?: string;
  onDone: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(0);
  const [errors, setErrors] = useState<ImportError[]>([]);
  const [error, setError] = useState("");

  async function onChange(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setCreated(0);
    setErrors([]);
    setError("");
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch(endpoint, { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setCreated(json.created ?? 0);
        onDone();
      } else if (Array.isArray(json.errors) && json.errors.length) {
        setErrors(json.errors);
      } else {
        setError(typeof json.error === "string" ? json.error : "Import failed.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div style={{ marginBottom: "1rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", alignItems: "center" }}>
        <button
          type="button"
          className="btn-outline"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? "Importing…" : label}
        </button>
        <a className="service-link" href={templateUrl} download>
          Download template
        </a>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden
          onChange={(e) => onChange(e.target.files?.[0])}
        />
      </div>
      {created > 0 && (
        <p className="partner-ok" role="status">
          Imported {created} row{created === 1 ? "" : "s"}.
        </p>
      )}
      {error && (
        <p className="sell-form-error" role="alert">
          {error}
        </p>
      )}
      {errors.length > 0 && (
        <ul
          role="alert"
          style={{ color: "#f0b429", fontSize: "0.85rem", margin: "0.5rem 0 0", paddingLeft: "1.1rem" }}
        >
          {errors.map((e, i) => (
            <li key={i}>
              Row {e.row}: {e.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
