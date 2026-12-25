"use client";

import { BADGES } from "@/data/badges";
import { earnedBadges } from "@/lib/achievements";
import { getCourseById } from "@/data/packages";
import type { Enrollment } from "@/lib/types";

const TIER_COLOR = { bronze: "#cd7f32", silver: "#c0c0c0", gold: "#f5c518" } as const;

/** Derived badge grid for the student's primary (active/completed) enrollment. */
export default function BadgesSection({ enrollments }: { enrollments: Enrollment[] }) {
  const enrollment =
    enrollments.find(
      (e) => e.status === "active" || e.status === "paused" || e.status === "completed",
    ) ?? null;
  if (!enrollment) return null;
  const course = getCourseById(enrollment.courseId);
  if (!course) return null;

  const earned = new Set(earnedBadges(enrollment, course).map((b) => b.id));

  return (
    <section style={{ marginTop: "1.25rem" }}>
      <h4 className="school-section-title">Badges</h4>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
          gap: "0.6rem",
        }}
      >
        {BADGES.map((b) => {
          const isEarned = earned.has(b.id);
          return (
            <div
              key={b.id}
              style={{
                padding: "0.7rem",
                background: "#141414",
                border: `1px solid ${isEarned ? TIER_COLOR[b.tier] : "#2a2a2a"}`,
                borderRadius: "12px",
                textAlign: "center",
                opacity: isEarned ? 1 : 0.55,
              }}
            >
              <div style={{ fontSize: "1.6rem" }} aria-hidden>
                {isEarned ? b.icon : "🔒"}
              </div>
              <strong style={{ display: "block", fontSize: "0.9rem" }}>{b.name}</strong>
              <p style={{ color: "#888", fontSize: "0.75rem", margin: "0.2rem 0 0" }}>
                {b.description}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
