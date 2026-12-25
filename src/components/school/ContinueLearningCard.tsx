import { getCourseById } from "@/data/packages";
import type { Enrollment } from "@/lib/types";
import ProgressRing from "./ProgressRing";
import { nextStep, progressOf } from "./progress";

/** Account-home card: continue the active course, or start one if not enrolled. */
export default function ContinueLearningCard({
  enrollment,
  onOpen,
}: {
  enrollment?: Enrollment | null;
  onOpen: () => void;
}) {
  if (enrollment) {
    const course = getCourseById(enrollment.courseId);
    const progress = progressOf(enrollment);
    const next = course ? nextStep(course, enrollment) : null;
    return (
      <div className="continue-card">
        <ProgressRing pct={progress.pct} size={56} />
        <div className="continue-card__main">
          <span className="continue-card__eyebrow">Continue learning</span>
          <h3 className="continue-card__name">{course?.name ?? enrollment.courseName}</h3>
          <p className="continue-card__next">{next ? `Next: ${next.title}` : "Course complete"}</p>
        </div>
        <button type="button" className="btn-primary continue-card__cta" onClick={onOpen}>
          Continue
        </button>
      </div>
    );
  }

  return (
    <div className="continue-card">
      <div className="continue-card__main">
        <span className="continue-card__eyebrow">Driving school</span>
        <h3 className="continue-card__name">Start your driving course</h3>
      </div>
      <button type="button" className="btn-primary continue-card__cta" onClick={onOpen}>
        Choose a course
      </button>
    </div>
  );
}
