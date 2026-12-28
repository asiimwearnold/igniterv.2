import type { ReactNode } from "react";
import { Skeleton } from "@/components/shell/Skeleton";

/**
 * Loading / empty / error states for a list. `loading` renders shimmering rows
 * (never an empty table that then pops in), `empty` is one sentence plus an
 * optional action, `error` explains and offers Retry.
 */
export default function ListState({
  kind,
  message,
  action,
  rows = 4,
  onRetry,
}: {
  kind: "loading" | "empty" | "error";
  message?: ReactNode;
  action?: ReactNode;
  rows?: number;
  onRetry?: () => void;
}) {
  if (kind === "loading") {
    return (
      <div className="dash-liststate dash-liststate--loading" aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} style={{ height: "56px" }} />
        ))}
      </div>
    );
  }
  return (
    <div className={`dash-liststate dash-liststate--${kind}`} role={kind === "error" ? "alert" : undefined}>
      <p>{message ?? (kind === "empty" ? "Nothing here yet." : "Something went wrong.")}</p>
      {kind === "error" && onRetry ? (
        <button type="button" className="btn-primary" onClick={onRetry}>
          Try again
        </button>
      ) : null}
      {action}
    </div>
  );
}
