"use client";

import { useState } from "react";
import {
  INSPECTION_CHECKLIST,
  type InspectionItem,
  type InspectionReport,
} from "@/lib/types";
import {
  CRITICAL_INSPECTION_ITEMS,
  INSPECTION_STANDARD,
  buildInspection,
  evaluateInspection,
  type InspectionInput,
} from "@/lib/inspection-standard";

/**
 * Pull the inspection checklist fields out of a FormData. Returns undefined
 * when the form was not touched at all (no inspector, no date, no ticks).
 */
export function inspectionInputFromForm(
  data: FormData,
): InspectionInput | undefined {
  const inspectedBy = String(data.get("inspectedBy") || "").trim();
  const inspectedAt = String(data.get("inspectedAt") || "").trim();
  const items: InspectionItem[] = INSPECTION_CHECKLIST.map((label) => ({
    label,
    passed: data.get(`insp-${label}`) === "on",
  }));
  const notes = String(data.get("inspectionNotes") || "").trim();
  const anyChecked = items.some((i) => i.passed);
  if (!inspectedBy && !inspectedAt && !anyChecked) return undefined;
  return {
    inspectedBy: inspectedBy || "Ignite RV workshop",
    inspectedAt: inspectedAt || new Date().toISOString().slice(0, 10),
    items,
    notes: notes || undefined,
  };
}

/** Canonical report (score derived from the checklist) built from a FormData. */
export function buildInspectionFromForm(
  data: FormData,
): InspectionReport | undefined {
  const input = inspectionInputFromForm(data);
  return input ? buildInspection(input) : undefined;
}

export default function InspectionFields({
  inspection,
}: {
  inspection?: InspectionReport;
}) {
  const [passed, setPassed] = useState<boolean[]>(() =>
    INSPECTION_CHECKLIST.map((label) => {
      if (!inspection) return true;
      const found = inspection.items?.find((i) => i.label === label);
      return found ? found.passed : true;
    }),
  );

  const today = new Date().toISOString().slice(0, 10);
  const preview = buildInspection({
    inspectedBy: inspection?.inspectedBy ?? "Ignite RV workshop",
    inspectedAt: inspection?.inspectedAt ?? today,
    items: INSPECTION_CHECKLIST.map((label, idx) => ({
      label,
      passed: passed[idx],
    })),
  });
  const evaluation = evaluateInspection(preview);
  const gradeLabel = evaluation.summary.split(" — ")[1] ?? "";

  return (
    <>
      <label className="cars-edit-field">
        <span>Inspected by</span>
        <input
          name="inspectedBy"
          defaultValue={inspection?.inspectedBy ?? "Ignite RV workshop"}
          placeholder="e.g. Ignite RV workshop"
          required
          minLength={2}
        />
      </label>
      <label className="cars-edit-field">
        <span>Inspection date</span>
        <input
          name="inspectedAt"
          type="date"
          defaultValue={inspection?.inspectedAt ?? today}
          required
        />
      </label>
      <div className="cars-edit-field cars-edit-field--full">
        <span>Inspection checklist — tick each check that passed</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem 0.9rem" }}>
          {INSPECTION_CHECKLIST.map((label, idx) => (
            <label
              key={label}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.35rem",
                fontSize: "0.82rem",
                color: "#bbb",
                textTransform: "none",
                letterSpacing: 0,
                fontWeight: 400,
              }}
            >
              <input
                type="checkbox"
                name={`insp-${label}`}
                checked={passed[idx]}
                onChange={() =>
                  setPassed((prev) =>
                    prev.map((value, i) => (i === idx ? !value : value)),
                  )
                }
                style={{ width: 15, height: 15, accentColor: "#e8440a" }}
              />
              {label}
            </label>
          ))}
        </div>
        <div
          className={`inspection-preview${
            evaluation.ok
              ? " inspection-preview--ok"
              : " inspection-preview--warn"
          }`}
        >
          <strong>Standard check: {evaluation.score}/100</strong>{" "}
          {evaluation.ok
            ? `— meets the Ignite RV standard (${gradeLabel})`
            : `— ${evaluation.reasons.join("; ")}`}
        </div>
        <small
          style={{
            color: "#888",
            fontSize: "0.75rem",
            marginTop: "0.3rem",
            display: "block",
          }}
        >
          Score is calculated from the ticks. To go live: at least{" "}
          {INSPECTION_STANDARD.minScore}/100 and all critical checks must pass (
          {CRITICAL_INSPECTION_ITEMS.join(", ")}).
        </small>
      </div>
      <label className="cars-edit-field cars-edit-field--full">
        <span>Inspection notes (optional)</span>
        <input
          name="inspectionNotes"
          defaultValue={inspection?.notes ?? ""}
          placeholder="e.g. Minor scuff on rear bumper; new tyres fitted"
        />
      </label>
    </>
  );
}
