import type { DrivingPackage } from "@/data/packages";
import type {
  CourseStep,
  CourseStepKind,
  Enrollment,
  EnrollmentStepStatus,
} from "@/lib/types";

export const PHASE_LABELS: Record<CourseStepKind, string> = {
  theory: "Theory",
  practical: "Practical",
  assessment: "Assessment",
  license: "Licence",
  workshop: "Workshop",
  certificate: "Certificate",
};

export function progressOf(e: Enrollment): {
  pct: number;
  completed: number;
  total: number;
} {
  const total = e.steps.length;
  const completed = e.steps.filter((s) => s.status === "completed").length;
  return { pct: total ? Math.round((completed / total) * 100) : 0, completed, total };
}

export function statusOf(
  e: Enrollment,
  stepId: string,
): EnrollmentStepStatus {
  return e.steps.find((s) => s.stepId === stepId)?.status ?? "not_started";
}

/** The first step that is not yet complete (or null when the course is done). */
export function nextStep(
  course: DrivingPackage,
  e: Enrollment,
): CourseStep | null {
  const nextId = e.steps.find((s) => s.status !== "completed")?.stepId;
  if (!nextId) return null;
  return course.path.find((s) => s.id === nextId) ?? null;
}

export function stepTitle(course: DrivingPackage | undefined, stepId: string): string {
  return course?.path.find((s) => s.id === stepId)?.title ?? stepId;
}

/** The course path grouped into its contiguous phases (theory → practical → …). */
export function phaseGroups(
  course: DrivingPackage,
): { kind: CourseStepKind; steps: CourseStep[] }[] {
  const groups: { kind: CourseStepKind; steps: CourseStep[] }[] = [];
  for (const step of course.path) {
    const last = groups[groups.length - 1];
    if (last && last.kind === step.kind) last.steps.push(step);
    else groups.push({ kind: step.kind, steps: [step] });
  }
  return groups;
}

export function formatDuration(min?: number): string {
  if (!min) return "";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}
