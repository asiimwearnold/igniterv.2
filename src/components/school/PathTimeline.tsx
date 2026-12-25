import { IconCheck, IconLock } from "@tabler/icons-react";
import type { CourseStep, EnrollmentStepStatus } from "@/lib/types";
import { formatDuration } from "./progress";

type StepState = "done" | "current" | "upcoming";

function Node({ state, locked }: { state: StepState; locked: boolean }) {
  if (state === "done") {
    return (
      <span className="timeline__node timeline__node--done" aria-hidden>
        <IconCheck size={13} stroke={3} />
      </span>
    );
  }
  if (locked) {
    return (
      <span
        className={`timeline__node timeline__node--lock${state === "current" ? " is-current" : ""}`}
        aria-hidden
      >
        <IconLock size={12} stroke={2} />
      </span>
    );
  }
  return (
    <span
      className={`timeline__node${state === "current" ? " is-current" : ""}`}
      aria-hidden
    />
  );
}

/**
 * Vertical timeline for one phase: a node + connector line on the left, the
 * step title, duration and (for instructor-only steps) an "Instructor" chip on
 * the right. Theory steps that aren't done open the step sheet on tap.
 */
export default function PathTimeline({
  steps,
  getStatus,
  currentStepId,
  onSelectTheory,
}: {
  steps: CourseStep[];
  getStatus: (stepId: string) => EnrollmentStepStatus;
  currentStepId: string | null;
  onSelectTheory?: (step: CourseStep) => void;
}) {
  return (
    <ol className="timeline">
      {steps.map((step, i) => {
        const status = getStatus(step.id);
        const state: StepState =
          status === "completed"
            ? "done"
            : step.id === currentStepId
              ? "current"
              : "upcoming";
        const locked = step.kind !== "theory";
        const tappable = !locked && state !== "done" && Boolean(onSelectTheory);
        const isLast = i === steps.length - 1;

        const content = (
          <>
            <span className="timeline__rail" aria-hidden>
              <Node state={state} locked={locked} />
              {!isLast && <span className="timeline__line" />}
            </span>
            <span className="timeline__body">
              <span
                className={`timeline__title${state === "current" ? " is-current" : ""}`}
              >
                {step.title}
              </span>
              {locked && (
                <span className="timeline__instructor">
                  <IconLock size={11} stroke={2} aria-hidden /> Instructor
                </span>
              )}
              {step.durationMin ? (
                <span className="timeline__dur">{formatDuration(step.durationMin)}</span>
              ) : null}
            </span>
          </>
        );

        return (
          <li key={step.id} className="timeline__item">
            {tappable ? (
              <button
                type="button"
                className="timeline__row"
                onClick={() => onSelectTheory?.(step)}
              >
                {content}
              </button>
            ) : (
              <div className="timeline__row">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
