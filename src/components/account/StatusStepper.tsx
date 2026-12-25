import type { FlowStep } from "@/lib/status-steps";

/** Compact horizontal progress stepper (done → current → todo). */
export default function StatusStepper({ steps }: { steps: FlowStep[] }) {
  if (steps.length === 0) return null;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "0.35rem",
        marginTop: "0.5rem",
      }}
    >
      {steps.map((s, i) => (
        <div key={s.label} style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
          {i > 0 && (
            <span style={{ color: "#3a3a3a", width: "12px", textAlign: "center" }} aria-hidden>
              →
            </span>
          )}
          <span style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <span
              style={{
                width: "9px",
                height: "9px",
                borderRadius: "999px",
                background: s.state === "todo" ? "#333" : "#e8440a",
                boxShadow:
                  s.state === "current" ? "0 0 0 3px rgba(232,68,10,0.2)" : undefined,
              }}
              aria-hidden
            />
            <span style={{ fontSize: "0.75rem", color: s.state === "todo" ? "#777" : "#ddd" }}>
              {s.label}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}
