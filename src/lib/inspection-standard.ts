import {
  INSPECTION_CHECKLIST,
  type InspectionItem,
  type InspectionReport,
} from "./types";

/**
 * Ignite RV inspection standard.
 *
 * The score is never typed in by hand — it is derived from the 8-point
 * checklist. To go live (listing approval, rental approval, post-repair
 * release) a car must reach MIN_SCORE and pass every critical check.
 */
export const CRITICAL_INSPECTION_ITEMS: readonly string[] = [
  "Engine & oil",
  "Transmission",
  "Brakes & suspension",
  "Electrical & battery",
  "Documents & history",
];

export const INSPECTION_STANDARD = {
  minScore: 75,
  criticalItems: CRITICAL_INSPECTION_ITEMS,
} as const;

export type InspectionGrade = "certified" | "pass" | "conditional" | "fail";

export const inspectionGradeLabels: Record<InspectionGrade, string> = {
  certified: "Certified (90+)",
  pass: "Meets standard",
  conditional: "Conditional",
  fail: "Below standard",
};

export type InspectionInput = {
  inspectedBy: string;
  inspectedAt: string;
  items: InspectionItem[];
  notes?: string;
};

/**
 * Canonical report builder: every checklist item is recorded in order (missing
 * ones count as failed) and the score is computed from the ticks.
 */
export function buildInspection(input: InspectionInput): InspectionReport {
  const passedByLabel = new Map(
    input.items.map((item) => [item.label, Boolean(item.passed)]),
  );
  const items: InspectionItem[] = INSPECTION_CHECKLIST.map((label) => ({
    label,
    passed: passedByLabel.get(label) ?? false,
  }));
  const passedCount = items.filter((i) => i.passed).length;
  const score = Math.round((passedCount / items.length) * 100);
  return {
    score,
    inspectedBy: input.inspectedBy.trim() || "Ignite RV workshop",
    inspectedAt: input.inspectedAt,
    items,
    notes: input.notes?.trim() || undefined,
  };
}

export type InspectionEvaluation = {
  ok: boolean;
  score: number;
  grade: InspectionGrade;
  passed: number;
  total: number;
  failedItems: string[];
  failedCritical: string[];
  reasons: string[];
  summary: string;
};

/** Evaluate any report against the standard (legacy reports without items use their stated score). */
export function evaluateInspection(
  report?: InspectionReport | null,
): InspectionEvaluation {
  const total = INSPECTION_CHECKLIST.length;

  if (!report) {
    return {
      ok: false,
      score: 0,
      grade: "fail",
      passed: 0,
      total,
      failedItems: [...INSPECTION_CHECKLIST],
      failedCritical: [...CRITICAL_INSPECTION_ITEMS],
      reasons: ["No inspection recorded"],
      summary: "No inspection on file — a passing inspection is required.",
    };
  }

  const passedMap = new Map((report.items ?? []).map((i) => [i.label, i.passed]));
  const hasItems = (report.items?.length ?? 0) > 0;
  const canonical = INSPECTION_CHECKLIST.map((label) => ({
    label,
    passed: hasItems ? Boolean(passedMap.get(label)) : true,
  }));
  const failedItems = hasItems
    ? canonical.filter((i) => !i.passed).map((i) => i.label)
    : [];
  const passedCount = hasItems ? total - failedItems.length : Math.round((report.score / 100) * total);
  const score = hasItems
    ? Math.round((passedCount / total) * 100)
    : Math.max(0, Math.min(100, Math.round(report.score)));
  const failedCritical = hasItems
    ? CRITICAL_INSPECTION_ITEMS.filter((label) => !passedMap.get(label))
    : [];

  const reasons: string[] = [];
  if (score < INSPECTION_STANDARD.minScore) {
    reasons.push(
      `score ${score}/100 is below the ${INSPECTION_STANDARD.minScore}/100 standard`,
    );
  }
  if (failedCritical.length > 0) {
    reasons.push(`critical check failed: ${failedCritical.join(", ")}`);
  }

  const ok = reasons.length === 0;
  const grade: InspectionGrade = !ok
    ? score >= 50
      ? "conditional"
      : "fail"
    : score >= 90
      ? "certified"
      : "pass";

  return {
    ok,
    score,
    grade,
    passed: passedCount,
    total,
    failedItems,
    failedCritical,
    reasons,
    summary: ok
      ? `${score}/100 — ${inspectionGradeLabels[grade]}`
      : `${score}/100 — ${reasons.join("; ")}`,
  };
}

/** Standard gate message for API 400 responses. */
export function inspectionGateError(evaluation: InspectionEvaluation): string {
  return `Inspection does not meet the Ignite RV standard (${INSPECTION_STANDARD.minScore}/100 + all critical checks): ${evaluation.reasons.join("; ")}.`;
}
