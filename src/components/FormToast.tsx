"use client";

import type { ReactNode } from "react";

type FormToastProps = {
  type: "success" | "error";
  message: string;
  onDismiss: () => void;
  /** Optional follow-up shown under the message (e.g. "create an account"). */
  action?: ReactNode;
};

export default function FormToast({ type, message, onDismiss, action }: FormToastProps) {
  return (
    <div className={`form-toast form-toast--${type}`} role="status">
      <span>
        {message}
        {action && <span className="form-toast__action">{action}</span>}
      </span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}
