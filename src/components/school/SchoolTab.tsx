"use client";

import { useState } from "react";
import { IconBrandWhatsapp, IconCheck, IconPhone } from "@tabler/icons-react";
import BottomSheet from "@/components/shell/BottomSheet";
import { toast } from "@/components/shell/Toast";
import { allCourses, getCourseById, TRACK_LABELS, type Course, type CourseTrack } from "@/data/packages";
import { SITE, whatsappMessage } from "@/lib/site";
import { enrollmentStatusLabels, type CourseStep, type Enrollment } from "@/lib/types";
import PhaseSection from "./PhaseSection";
import ProgressRing from "./ProgressRing";
import StepSheet from "./StepSheet";
import { formatDuration, nextStep, phaseGroups, progressOf } from "./progress";
import BadgesSection from "./BadgesSection";
import CompetitionsSection from "./CompetitionsSection";

type Student = { name: string; phone: string };

export default function SchoolTab({
  enrollments,
  student,
  onEnroll,
  onUpdateTheoryStep,
  onNavigateToLicence,
}: {
  enrollments: Enrollment[];
  student: Student;
  onEnroll: (courseId: string) => Promise<void>;
  onUpdateTheoryStep: (
    enrollmentId: string,
    stepId: string,
    status: "completed" | "not_started",
  ) => Promise<void>;
  onNavigateToLicence: () => void;
}) {
  const enrollment =
    enrollments.find((e) => e.status === "active" || e.status === "paused") ??
    enrollments.find((e) => e.status === "completed") ??
    null;

  const [confirming, setConfirming] = useState<Course | null>(null);
  const [justEnrolled, setJustEnrolled] = useState<Course | null>(null);
  const [busy, setBusy] = useState(false);
  const [track, setTrack] = useState<CourseTrack>("driving");

  const [sheetStep, setSheetStep] = useState<CourseStep | null>(null);
  const [sheetMode, setSheetMode] = useState<"theory" | "view">("theory");
  const [sheetBusy, setSheetBusy] = useState(false);

  const course = enrollment ? getCourseById(enrollment.courseId) : undefined;
  const progress = enrollment ? progressOf(enrollment) : null;
  const next = course && enrollment ? nextStep(course, enrollment) : null;
  const groups = course ? phaseGroups(course) : [];
  const currentStepId = next?.id ?? null;
  const isComplete = Boolean(
    enrollment && (enrollment.status === "completed" || (progress && progress.completed === progress.total)),
  );

  const getStatus = (stepId: string) =>
    enrollment?.steps.find((s) => s.stepId === stepId)?.status ?? ("not_started" as const);

  async function confirmEnrol() {
    if (!confirming) return;
    setBusy(true);
    await onEnroll(confirming.id);
    setBusy(false);
    setJustEnrolled(confirming);
    setConfirming(null);
  }

  async function confirmStepDone() {
    if (!sheetStep || !enrollment) return;
    setSheetBusy(true);
    await onUpdateTheoryStep(enrollment.id, sheetStep.id, "completed");
    setSheetBusy(false);
    setSheetStep(null);
    toast("Lesson marked done", "success", undefined, {
      label: "Undo",
      onClick: () => onUpdateTheoryStep(enrollment.id, sheetStep.id, "not_started"),
    });
  }

  // ── Not enrolled: the catalogue is the whole screen ────────────────────────
  if (!enrollment && !justEnrolled) {
    return (
      <div className="school-tab">
        <div style={{ display: "flex", gap: "0.4rem", marginBottom: "1rem", flexWrap: "wrap" }}>
          {(["driving", "mechanics", "custom_build"] as CourseTrack[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTrack(t)}
              style={{
                padding: "0.45rem 0.9rem",
                borderRadius: "999px",
                border: `1px solid ${track === t ? "#e8440a" : "#333"}`,
                background: track === t ? "rgba(232,68,10,0.15)" : "transparent",
                color: track === t ? "#e8440a" : "#ccc",
                cursor: "pointer",
                fontSize: "0.85rem",
              }}
            >
              {TRACK_LABELS[t]}
            </button>
          ))}
        </div>

        <div className="school-catalogue">
          {allCourses
            .filter((pkg) => pkg.track === track)
            .map((pkg) => (
              <article key={pkg.id} className="course-card">
                {pkg.featured && <span className="course-card__badge">Most popular</span>}
                <h3 className="course-card__name">{pkg.name}</h3>
                <p className="course-card__price">{pkg.price}</p>
                <p className="course-card__meta">
                  {pkg.path.length} steps · {TRACK_LABELS[pkg.track]}
                </p>
                <p className="course-card__desc">{pkg.description}</p>
                <button type="button" className="btn-primary" onClick={() => setConfirming(pkg)}>
                  Choose
                </button>
              </article>
            ))}
        </div>

        <BottomSheet
          open={!!confirming}
          onClose={() => setConfirming(null)}
          title={confirming?.name ?? ""}
          label="Confirm enrolment"
          footer={
            confirming ? (
              <div className="step-sheet__actions">
                <button type="button" className="btn-primary" disabled={busy} onClick={confirmEnrol}>
                  {busy ? "Enrolling…" : "Confirm enrolment"}
                </button>
              </div>
            ) : undefined
          }
        >
          {confirming && (
            <div className="enrol-sheet">
              <ul className="enrol-sheet__list">
                <li>Full learning path · {confirming.path.length} steps</li>
                <li>{confirming.description}</li>
              </ul>
              <p className="enrol-sheet__price">{confirming.price}</p>
              <p className="enrol-sheet__phone">
                We&apos;ll contact you on <strong>{student.phone}</strong>
              </p>
            </div>
          )}
        </BottomSheet>
      </div>
    );
  }

  // ── Just-enrolled success screen ───────────────────────────────────────────
  if (justEnrolled) {
    return (
      <div className="school-tab">
        <div className="school-success">
          <span className="school-success__check" aria-hidden>
            <IconCheck size={30} stroke={2.5} />
          </span>
          <h3>You&apos;re enrolled in {justEnrolled.name}</h3>
          <p>First up: {justEnrolled.path[0]?.title}</p>
          <button type="button" className="btn-primary" onClick={() => setJustEnrolled(null)}>
            Start learning
          </button>
        </div>
      </div>
    );
  }

  if (!enrollment || !course || !progress) {
    return null;
  }

  const otherCourses = allCourses.filter((p) => p.id !== course.id && p.track === course.track);

  return (
    <div className="school-tab">
      {/* 1. Summary header */}
      <div className="school-summary">
        <ProgressRing pct={progress.pct} size={64} />
        <div className="school-summary__main">
          <h3 className="school-summary__name">{course.name}</h3>
          <p className="school-summary__meta">
            {progress.completed} of {progress.total} steps
          </p>
          <span className="school-chip">{enrollmentStatusLabels[enrollment.status]}</span>
        </div>
      </div>

      {/* 2. Next-up card (or completed) */}
      {isComplete ? (
        <div className="school-next school-next--done">
          <h3>You&apos;ve completed {course.name} 🎉</h3>
          <p>Great work. Let&apos;s get your licence sorted.</p>
          <button type="button" className="btn-primary" onClick={onNavigateToLicence}>
            Continue to licence
          </button>
        </div>
      ) : next ? (
        <div className="school-next">
          <span className="school-next__eyebrow">Next up</span>
          <h3>{next.title}</h3>
          {next.durationMin ? (
            <p className="school-next__dur">{formatDuration(next.durationMin)}</p>
          ) : null}
          {next.description ? <p className="school-next__desc">{next.description}</p> : null}
          {next.kind === "theory" ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setSheetMode("theory");
                setSheetStep(next);
              }}
            >
              Mark as done
            </button>
          ) : next.kind === "practical" ? (
            <>
              <a
                className="btn-primary"
                href={whatsappMessage(
                  `Hi Ignite RV, I'm ${student.name}. I'd like to book my next lesson: ${course.name} — ${next.title}.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                Message your instructor
              </a>
              <p className="school-next__note">Your instructor marks this lesson complete.</p>
            </>
          ) : next.kind === "license" ? (
            <button type="button" className="btn-primary" onClick={onNavigateToLicence}>
              View details
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setSheetMode("view");
                setSheetStep(next);
              }}
            >
              View details
            </button>
          )}
        </div>
      ) : null}

      {/* 3. The path */}
      <div className="school-path-group">
        <h4 className="school-section-title">Your path</h4>
        {groups.map((g) => (
          <PhaseSection
            key={g.kind}
            kind={g.kind}
            steps={g.steps}
            getStatus={getStatus}
            currentStepId={currentStepId}
            onSelectTheory={(step) => {
              setSheetMode("theory");
              setSheetStep(step);
            }}
          />
        ))}
      </div>

      {/* 4. Help row */}
      <div className="school-help">
        <a href={`tel:${SITE.phoneTel}`} className="btn-outline">
          <IconPhone size={17} stroke={1.9} aria-hidden /> Call school
        </a>
        <a
          href={whatsappMessage(`Hi Ignite RV, I'm ${student.name} and I have a question about ${course.name}.`)}
          className="btn-outline"
          target="_blank"
          rel="noopener noreferrer"
        >
          <IconBrandWhatsapp size={17} stroke={1.9} aria-hidden /> WhatsApp
        </a>
      </div>

      {/* 5. Other courses (collapsed) */}
      {otherCourses.length > 0 && (
        <details className="school-other">
          <summary>Other courses</summary>
          <div className="school-other__list">
            {otherCourses.map((pkg) => (
              <div key={pkg.id} className="school-other__row">
                <span>{pkg.name}</span>
                <strong>{pkg.price}</strong>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* 6. Achievements */}
      <BadgesSection enrollments={enrollments} />
      <CompetitionsSection />

      <StepSheet
        step={sheetStep}
        mode={sheetMode}
        busy={sheetBusy}
        onConfirm={confirmStepDone}
        onClose={() => setSheetStep(null)}
      />
    </div>
  );
}
