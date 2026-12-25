"use client";

import { useCallback, useEffect, useState } from "react";
import { IconChevronRight } from "@tabler/icons-react";
import BottomSheet from "@/components/shell/BottomSheet";
import { PHASE_LABELS, phaseGroups, progressOf } from "@/components/school/progress";
import { courseTrack, getCourseById, TRACK_LABELS, type CourseTrack } from "@/data/packages";
import type { Enrollment } from "@/lib/types";

function nextInfo(e: Enrollment) {
  const course = getCourseById(e.courseId);
  const next = e.steps.find((s) => s.status !== "completed");
  if (!next || !course) return null;
  const step = course.path.find((s) => s.id === next.stepId);
  return { step, id: next.stepId };
}

export default function StudentsPanel() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Enrollment | null>(null);
  const [busy, setBusy] = useState(false);
  const [trackFilter, setTrackFilter] = useState<"all" | CourseTrack>("all");

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/enrollments");
    if (!res.ok) return null;
    const list = await res.json();
    setEnrollments(list);
    return list as Enrollment[];
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/enrollments")
      .then((res) => (res.ok ? res.json() : null))
      .then((list) => {
        if (!active) return;
        if (list) setEnrollments(list);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function completeCurrentStep(e: Enrollment) {
    const info = nextInfo(e);
    if (!info) return;
    setBusy(true);
    await fetch(`/api/dashboard/enrollments/${e.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stepId: info.id, stepStatus: "completed" }),
    });
    setBusy(false);
    const list = await load();
    if (list) setSelected(list.find((x) => x.id === e.id) ?? null);
  }

  async function setStatus(id: string, status: string) {
    await fetch(`/api/dashboard/enrollments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentStatus: status }),
    });
    const list = await load();
    if (list) setSelected(list.find((x) => x.id === id) ?? null);
  }

  const selectedCourse = selected ? getCourseById(selected.courseId) : undefined;
  const selectedNext = selected ? nextInfo(selected) : undefined;
  const canComplete = Boolean(
    selectedNext?.step &&
      selectedNext.step.kind !== "theory" &&
      selectedNext.step.kind !== "license",
  );

  const filtered =
    trackFilter === "all"
      ? enrollments
      : enrollments.filter((e) => courseTrack(e.courseId) === trackFilter);

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Students</h2>
        <p>Driving, mechanics &amp; custom-build enrollments.</p>
      </div>

      <div className="dashboard-filters">
        <button
          type="button"
          className={`filter-btn${trackFilter === "all" ? " active" : ""}`}
          onClick={() => setTrackFilter("all")}
        >
          All
        </button>
        {(["driving", "mechanics", "custom_build"] as CourseTrack[]).map((t) => (
          <button
            key={t}
            type="button"
            className={`filter-btn${trackFilter === t ? " active" : ""}`}
            onClick={() => setTrackFilter(t)}
          >
            {TRACK_LABELS[t]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="today-skel" aria-hidden="true">
          <div />
          <div />
        </div>
      ) : enrollments.length === 0 ? (
        <p className="dashboard-empty">No students enrolled yet.</p>
      ) : (
        <ul className="student-list">
          {filtered.map((e) => {
            const progress = progressOf(e);
            const next = nextInfo(e);
            return (
              <li key={e.id}>
                <button type="button" className="student-card" onClick={() => setSelected(e)}>
                  <span className="student-card__main">
                    <strong>{e.name}</strong>
                    <span className="student-card__course">
                      {e.courseName} · {TRACK_LABELS[courseTrack(e.courseId) ?? "driving"]}
                    </span>
                    <span className="student-card__next">
                      {next?.step ? `Next: ${next.step.title}` : "Course complete"}
                    </span>
                  </span>
                  <span className="student-card__progress" aria-hidden>
                    <i style={{ width: `${progress.pct}%` }} />
                  </span>
                  <span className="student-card__pct">{progress.pct}%</span>
                  <IconChevronRight size={18} stroke={2} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <BottomSheet
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ""}
        label="Student details"
      >
        {selected && selectedCourse && (
          <div className="student-sheet">
            <div className="student-sheet__head">
              <span className="student-sheet__course">
                {selected.courseName} · {TRACK_LABELS[selectedCourse.track]}
              </span>
              <select
                className="status-select"
                value={selected.status}
                onChange={(ev) => setStatus(selected.id, ev.target.value)}
                aria-label="Enrollment status"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div className="student-sheet__phases">
              {phaseGroups(selectedCourse).map((g) => {
                const done = g.steps.filter(
                  (s) => selected.steps.find((x) => x.stepId === s.id)?.status === "completed",
                ).length;
                return (
                  <div key={g.kind} className="student-sheet__phase">
                    <span className="student-sheet__phase-label">{PHASE_LABELS[g.kind]}</span>
                    <span className="student-sheet__phase-count">
                      {done}/{g.steps.length}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="student-sheet__next">
              {selectedNext?.step ? (
                <>
                  <span className="student-sheet__eyebrow">Current step</span>
                  <strong>{selectedNext.step.title}</strong>
                  {canComplete ? (
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busy}
                      onClick={() => completeCurrentStep(selected)}
                    >
                      {busy ? "Completing…" : "Complete lesson"}
                    </button>
                  ) : selectedNext.step.kind === "theory" ? (
                    <p className="student-sheet__note">
                      The student completes theory steps in their own account.
                    </p>
                  ) : (
                    <p className="student-sheet__note">
                      This step is tracked in the Licences panel.
                    </p>
                  )}
                </>
              ) : (
                <p className="student-sheet__note">All steps completed. 🎉</p>
              )}
            </div>
          </div>
        )}
      </BottomSheet>
    </>
  );
}
