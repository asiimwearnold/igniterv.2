import {
  BADGES,
  COMPETITIONS,
  type BadgeDef,
  type BadgeProgress,
  type CompetitionEntry,
} from "@/data/badges";
import type { Course } from "@/data/packages";
import type { Enrollment } from "@/lib/types";

export function computeBadgeProgress(
  enrollment: Enrollment,
  course: Course,
): BadgeProgress {
  const total = enrollment.steps.length;
  const completed = enrollment.steps.filter((s) => s.status === "completed").length;
  const pct = total ? Math.round((completed / total) * 100) : 0;

  const doneCount = (kinds: string[]) =>
    course.path.filter(
      (step) =>
        kinds.includes(step.kind) &&
        enrollment.steps.find((s) => s.stepId === step.id)?.status === "completed",
    ).length;
  const kindCount = (kinds: string[]) =>
    course.path.filter((step) => kinds.includes(step.kind)).length;

  return {
    pct,
    completed,
    total,
    courseCompleted:
      enrollment.status === "completed" || (total > 0 && completed === total),
    completedTheory: doneCount(["theory"]),
    totalTheory: kindCount(["theory"]),
    completedHandsOn: doneCount(["practical", "workshop"]),
    totalHandsOn: kindCount(["practical", "workshop"]),
    completedAssessments: doneCount(["assessment"]),
    totalAssessments: kindCount(["assessment"]),
  };
}

export function earnedBadges(enrollment: Enrollment, course: Course): BadgeDef[] {
  const p = computeBadgeProgress(enrollment, course);
  return BADGES.filter((b) => b.rule(p));
}

export function badgeEarned(badge: BadgeDef, progress: BadgeProgress): boolean {
  return badge.rule(progress);
}

/** A student's competition score: total completed steps across their enrollments. */
export function competitionScore(
  customerId: string | undefined,
  enrollments: Enrollment[],
): number {
  return enrollments
    .filter((e) => e.customerId === customerId)
    .reduce((sum, e) => sum + e.steps.filter((s) => s.status === "completed").length, 0);
}

export type Standing = { entry: CompetitionEntry; score: number };

export function standingsFor(
  competitionId: string,
  entries: CompetitionEntry[],
  enrollments: Enrollment[],
): Standing[] {
  return entries
    .filter((e) => e.competitionId === competitionId)
    .map((entry) => ({ entry, score: competitionScore(entry.customerId, enrollments) }))
    .sort((a, b) => b.score - a.score);
}

export { BADGES, COMPETITIONS };
