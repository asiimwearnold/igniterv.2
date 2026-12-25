"use client";

import { useCallback, useEffect, useState } from "react";
import type { Enrollment } from "@/lib/types";
import { getCourseById } from "@/data/packages";

function pctOf(e: Enrollment): number {
  const total = e.steps.length;
  const done = e.steps.filter((s) => s.status === "completed").length;
  return total ? Math.round((done / total) * 100) : 0;
}

export default function StudentsPanel() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/enrollments");
    if (res.ok) setEnrollments(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/enrollments")
      .then((res) => (res.ok ? res.json() : []))
      .then((d) => {
        if (!active) return;
        setEnrollments(d);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function setStep(id: string, stepId: string) {
    await fetch(`/api/dashboard/enrollments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stepId, stepStatus: "completed" }),
    });
    load();
  }

  async function setStatus(id: string, status: string) {
    await fetch(`/api/dashboard/enrollments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enrollmentStatus: status }),
    });
    load();
  }

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Students</h2>
        <p>Driving-school enrollments and learning-path progress.</p>
      </div>

      <div className="dashboard-table-wrap">
        {loading ? (
          <p className="dashboard-empty">Loading…</p>
        ) : enrollments.length === 0 ? (
          <p className="dashboard-empty">No students enrolled yet.</p>
        ) : (
          <table className="dashboard-table dashboard-table--compact">
            <thead>
              <tr>
                <th>Student</th>
                <th>Phone</th>
                <th>Course</th>
                <th>Progress</th>
                <th>Status</th>
                <th>Steps</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((e) => {
                const course = getCourseById(e.courseId);
                const done = e.steps.filter((s) => s.status === "completed").length;
                return (
                  <tr key={e.id}>
                    <td>
                      <strong>{e.name}</strong>
                      {e.email && (
                        <div style={{ color: "#888", fontSize: "0.78rem" }}>{e.email}</div>
                      )}
                    </td>
                    <td>{e.phone}</td>
                    <td>{e.courseName}</td>
                    <td>{pctOf(e)}%</td>
                    <td>
                      <select
                        className="status-select"
                        value={e.status}
                        onChange={(ev) => setStatus(e.id, ev.target.value)}
                      >
                        <option value="active">Active</option>
                        <option value="paused">Paused</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td>
                      <details className="lead-more">
                        <summary>
                          {done}/{e.steps.length} steps
                        </summary>
                        <div className="lead-more__body" style={{ maxWidth: 460 }}>
                          {(course?.path ?? []).map((step) => {
                            const s = e.steps.find((x) => x.stepId === step.id);
                            const isDone = s?.status === "completed";
                            return (
                              <div
                                key={step.id}
                                style={{
                                  display: "flex",
                                  gap: "0.5rem",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                }}
                              >
                                <span style={{ textDecoration: isDone ? "line-through" : "none" }}>
                                  {step.title}
                                </span>
                                {!isDone && (
                                  <button
                                    type="button"
                                    className="btn-outline"
                                    onClick={() => setStep(e.id, step.id)}
                                    style={{ fontSize: "0.72rem", padding: "0.2rem 0.5rem" }}
                                  >
                                    Complete
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
