import Link from "next/link";

export type KpiTile = {
  key: string;
  label: string;
  value: number | string;
  active?: boolean;
  onSelect?: () => void;
  href?: string;
};

/**
 * A row of headline numbers. Tiles take you somewhere: either a link
 * (`href`) or a filter toggle (`onSelect`), never a dead number.
 */
export default function KpiStrip({ items, label }: { items: KpiTile[]; label?: string }) {
  return (
    <div className="dash-kpis" role="group" aria-label={label ?? "Key numbers"}>
      {items.map((it) => {
        const cls = `dash-kpi${it.active ? " is-active" : ""}${it.value === 0 ? " is-zero" : ""}`;
        const inner = (
          <>
            <span className="dash-kpi__value">{it.value}</span>
            <span className="dash-kpi__label">{it.label}</span>
          </>
        );
        if (it.href) {
          return (
            <Link key={it.key} href={it.href} className={cls}>
              {inner}
            </Link>
          );
        }
        return (
          <button
            key={it.key}
            type="button"
            className={cls}
            aria-pressed={it.active}
            onClick={it.onSelect}
          >
            {inner}
          </button>
        );
      })}
    </div>
  );
}
