import { useState } from "react";
import { IconCheck, IconChevronDown, IconLock } from "@tabler/icons-react";
import type { CourseStep, CourseStepKind, EnrollmentStepStatus } from "@/lib/types";
import PathTimeline from "./PathTimeline";
import { PHASE_LABELS } from "./progress";

/**
 * One collapsible phase of the learning path. Completed phases collapse with a
 * check, the current phase opens, and future phases stay locked. The practical
 * phase adds a segmented mini-bar and collapses to "current + next 2" lessons.
 */
export default function PhaseSection({
  kind,
  steps,
  getStatus,
  currentStepId,
  onSelectTheory,
}: {
  kind: CourseStepKind;
  steps: CourseStep[];
  getStatus: (stepId: string) => EnrollmentStepStatus;
  currentStepId: string | null;
  onSelectTheory: (step: CourseStep) => void;
}) {
  const doneCount = steps.filter((s) => getStatus(s.id) === "completed").length;
  const isComplete = doneCount === steps.length;
  const isCurrent = steps.some((s) => s.id === currentStepId);
  const isFuture = doneCount === 0 && !isCurrent;
  const locked = isFuture;

  const [open, setOpen] = useState(isCurrent && !isComplete);
  const [showAllPractical, setShowAllPractical] = useState(false);

  function toggle() {
    if (locked) return;
    setOpen((v) => !v);
  }

  const visiblePractical = (() => {
    if (kind !== "practical" || showAllPractical) return steps;
    const idx = steps.findIndex((s) => s.id === currentStepId);
    const start = idx >= 0 ? idx : 0;
    return steps.slice(start, start + 3);
  })();

  return (
    <section className={`phase${open ? " is-open" : ""}${locked ? " is-locked" : ""}`}>
      <button
        type="button"
        className="phase__head"
        onClick={toggle}
        disabled={locked}
        aria-expanded={open}
      >
        <span className="phase__label">
          {PHASE_LABELS[kind]}
          <span className="phase__count">
            {doneCount}/{steps.length}
          </span>
        </span>
        <span className="phase__bar" aria-hidden>
          <i style={{ width: `${steps.length ? (doneCount / steps.length) * 100 : 0}%` }} />
        </span>
        <span className="phase__toggle" aria-hidden>
          {isComplete ? (
            <IconCheck size={18} stroke={2.5} />
          ) : locked ? (
            <IconLock size={16} stroke={2} />
          ) : (
            <IconChevronDown size={18} stroke={2} />
          )}
        </span>
      </button>

      {open && (
        <div className="phase__body">
          {kind === "practical" && (
            <div className="phase__segments" aria-hidden>
              {steps.map((s) => {
                const st = getStatus(s.id);
                const cls =
                  st === "completed"
                    ? "is-done"
                    : s.id === currentStepId
                      ? "is-current"
                      : "";
                return <i key={s.id} className={cls} />;
              })}
            </div>
          )}

          <PathTimeline
            steps={visiblePractical}
            getStatus={getStatus}
            currentStepId={currentStepId}
            onSelectTheory={onSelectTheory}
          />

          {kind === "practical" && steps.length > 3 && (
            <button
              type="button"
              className="phase__show-all"
              onClick={() => setShowAllPractical((v) => !v)}
            >
              {showAllPractical ? "Show less" : `Show all ${steps.length}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
