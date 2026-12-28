import type { ReactNode } from "react";

/** Page heading for dashboard screens: the single visible <h1> on the page. */
export default function PageHead({
  title,
  sub,
  actions,
}: {
  title: string;
  sub?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="dash-pagehead">
      <div>
        <h1 className="dash-pagehead__title">{title}</h1>
        {sub ? <p className="dash-pagehead__sub">{sub}</p> : null}
      </div>
      {actions ? <div className="dash-pagehead__actions">{actions}</div> : null}
    </header>
  );
}
