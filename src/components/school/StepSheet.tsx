import { IconClock } from "@tabler/icons-react";
import BottomSheet from "@/components/shell/BottomSheet";
import type { CourseStep } from "@/lib/types";
import { formatDuration } from "./progress";

/** Bottom sheet for a single path step. `theory` steps get a "Mark as done"
 *  action; assessment/licence steps open read-only ("view" mode). */
export default function StepSheet({
  step,
  mode,
  busy,
  onConfirm,
  onClose,
}: {
  step: CourseStep | null;
  mode: "theory" | "view";
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet
      open={!!step}
      onClose={onClose}
      title={step?.title ?? ""}
      label="Step details"
      footer={
        step && mode === "theory" ? (
          <div className="step-sheet__actions">
            <button type="button" className="btn-primary" disabled={busy} onClick={onConfirm}>
              {busy ? "Marking…" : "Mark as done"}
            </button>
          </div>
        ) : undefined
      }
    >
      {step && (
        <div className="step-sheet">
          {step.description && <p className="step-sheet__desc">{step.description}</p>}
          {step.durationMin ? (
            <p className="step-sheet__meta">
              <IconClock size={15} stroke={1.9} aria-hidden /> {formatDuration(step.durationMin)}
            </p>
          ) : null}
        </div>
      )}
    </BottomSheet>
  );
}
