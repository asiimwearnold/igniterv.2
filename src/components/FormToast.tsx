"use client";

type FormToastProps = {
  type: "success" | "error";
  message: string;
  onDismiss: () => void;
};

export default function FormToast({ type, message, onDismiss }: FormToastProps) {
  return (
    <div className={`form-toast form-toast--${type}`} role="status">
      <span>{message}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}
