"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { GAUGE_THEMES, gaugeTheme, type GaugeThemeSlug } from "@/lib/gauge-themes";

/**
 * Gauge theme knob: a drive-mode style rotary selector on the band's right
 * side. The face shows the badge of the active theme, which is the badge of
 * the speedometer behind it.
 *
 * Interaction:
 *   - click or tap the dial: advance to the next theme (works on touch);
 *   - the marks above the dial are radio inputs, so direct pick, arrow keys,
 *     Tab and screen readers come from the browser;
 *   - a polite live region announces the new theme name.
 */
export default function GaugeKnob({
  value,
  onChange,
  busy = false,
}: {
  value: GaugeThemeSlug;
  onChange: (next: GaugeThemeSlug) => void;
  busy?: boolean;
}) {
  const active = gaugeTheme(value);
  const index = Math.max(
    0,
    GAUGE_THEMES.findIndex((theme) => theme.slug === active.slug),
  );
  const angle = -40 + index * 40;
  const next = GAUGE_THEMES[(index + 1) % GAUGE_THEMES.length];

  return (
    <div
      className="gauge-knob"
      data-busy={busy ? "true" : undefined}
      style={{ "--knob-angle": `${angle}deg` } as CSSProperties}
    >
      <div className="gauge-knob__marks" role="radiogroup" aria-label="Gauge theme">
        {GAUGE_THEMES.map((theme) => {
          const checked = theme.slug === active.slug;
          return (
            <label
              key={theme.slug}
              className="gauge-knob__mark"
              data-active={checked ? "true" : undefined}
            >
              <input
                type="radio"
                name="gauge-theme"
                value={theme.slug}
                checked={checked}
                aria-label={theme.label}
                onChange={() => onChange(theme.slug)}
              />
              <span className="gauge-knob__dot" aria-hidden="true" />
            </label>
          );
        })}
      </div>
      <button
        type="button"
        className="gauge-knob__dial"
        onClick={() => onChange(next.slug)}
        aria-label={`Next gauge theme, current ${active.label}`}
        title={`Gauge theme: ${active.label}`}
      >
        <span className="gauge-knob__rim" aria-hidden="true" />
        <span className="gauge-knob__face" aria-hidden="true">
          <Image src={active.logo} alt="" width={30} height={30} unoptimized />
        </span>
      </button>
      <span className="gauge-knob__live" role="status" aria-live="polite">
        {`Gauge theme: ${active.label}`}
      </span>
    </div>
  );
}
