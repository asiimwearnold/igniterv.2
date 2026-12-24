import type { ReactNode } from "react";

type FormFieldProps = {
  /** id of the input/select/textarea inside — connects the label and errors. */
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
};

/**
 * Label + control + hint/error wrapper for app forms. The control should set
 * `id={id}` and, when there is an error, `aria-invalid="true"` and
 * `aria-describedby={`${id}-error`}` so screen readers announce the problem.
 */
export default function FormField({
  id,
  label,
  hint,
  error,
  optional = false,
  children,
}: FormFieldProps) {
  return (
    <div className={`form-field${error ? " has-error" : ""}`}>
      <label className="form-field__label" htmlFor={id}>
        {label}
        {optional ? <span className="form-field__optional">Optional</span> : null}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="form-field__hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="form-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
