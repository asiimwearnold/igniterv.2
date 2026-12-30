import type { ReactNode } from "react";

/** A bordered dashboard surface: header strip (title, meta, actions) + body. */
export default function Panel({
  title,
  meta,
  actions,
  children,
  className = "",
}: {
  title?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`dash-panel ${className}`.trim()}>
      {title || meta || actions ? (
        <header className="dash-panel__head">
          <div className="dash-panel__heading">
            {title ? <h2 className="dash-panel__title">{title}</h2> : null}
            {meta ? <span className="dash-panel__meta">{meta}</span> : null}
          </div>
          {actions ? <div className="dash-panel__actions">{actions}</div> : null}
        </header>
      ) : null}
      <div className="dash-panel__body">{children}</div>
    </section>
  );
}
