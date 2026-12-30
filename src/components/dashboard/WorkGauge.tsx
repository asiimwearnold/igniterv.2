"use client";

import { useEffect, useState } from "react";
import { WORKLOAD_ZONE_LABELS, type WorkloadZone } from "@/lib/workload";

/**
 * Car-dashboard dial: 270 degree sweep, tick ring, redline band, tapered needle
 * and hub. Pure SVG so it costs nothing on the wire, renders on the server, and
 * scales to any size (30px chip dial, 150px popover dial).
 *
 * The needle sweeps from zero on first mount like a car self-test, then eases
 * to each new value. Under `prefers-reduced-motion` it renders at value at once.
 */

const CX = 100;
const CY = 84;
const R = 70;
const SWEEP = 270;
const START = -135;
const REDLINE_FROM = 0.8;
const TICKS = 30;

function polar(angleDeg: number, radius: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [CX + radius * Math.sin(rad), CY - radius * Math.cos(rad)];
}

function arcPath(fromDeg: number, toDeg: number, radius: number): string {
  const [x1, y1] = polar(fromDeg, radius);
  const [x2, y2] = polar(toDeg, radius);
  const large = Math.abs(toDeg - fromDeg) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

const TRACK = arcPath(START, START + SWEEP, R);
const REDLINE = arcPath(START + SWEEP * REDLINE_FROM, START + SWEEP, R);
const ARC_LEN = 2 * Math.PI * R * (SWEEP / 360);

const TICK_MARKS = Array.from({ length: TICKS + 1 }, (_, i) => {
  const t = i / TICKS;
  const angle = START + SWEEP * t;
  const major = i % 3 === 0;
  const [x1, y1] = polar(angle, 62);
  const [x2, y2] = polar(angle, major ? 51 : 56);
  return { key: i, major, red: t >= REDLINE_FROM, x1, y1, x2, y2 };
});

function useGaugeValue(target: number): number {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    // One frame after mount so the needle sweeps from zero (the car self-test)
    // instead of popping straight to value. Reduced motion is handled in CSS by
    // dropping the transition, which makes this frame change instant.
    const raf = window.requestAnimationFrame(() => setShown(target));
    return () => window.cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

export default function WorkGauge({
  load,
  zone,
  open,
  showReadout = false,
  label,
}: {
  load: number;
  zone: WorkloadZone;
  open: number;
  showReadout?: boolean;
  /** Accessible name. Omit when the dial sits inside a labelled button. */
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(1, load));
  const shown = useGaugeValue(clamped);
  const angle = START + SWEEP * shown;
  const a11y = label
    ? { role: "img" as const, "aria-label": label }
    : { "aria-hidden": true as const };

  return (
    <svg
      className={`work-gauge work-gauge--${zone}`}
      viewBox={showReadout ? "0 0 200 176" : "0 0 200 148"}
      {...a11y}
    >
      <path className="work-gauge__track" d={TRACK} fill="none" strokeWidth={10} strokeLinecap="round" />
      <path className="work-gauge__redline" d={REDLINE} fill="none" strokeWidth={10} strokeLinecap="butt" />
      {TICK_MARKS.map((tick) => (
        <line
          key={tick.key}
          className={`work-gauge__tick${tick.major ? " work-gauge__tick--major" : ""}${tick.red ? " work-gauge__tick--red" : ""}`}
          x1={tick.x1}
          y1={tick.y1}
          x2={tick.x2}
          y2={tick.y2}
          strokeWidth={tick.major ? 2.4 : 1.4}
          strokeLinecap="round"
        />
      ))}
      <path
        className="work-gauge__arc"
        d={TRACK}
        fill="none"
        strokeWidth={10}
        strokeLinecap="round"
        strokeDasharray={ARC_LEN}
        strokeDashoffset={ARC_LEN * (1 - shown)}
      />
      <polygon
        className="work-gauge__needle"
        points={`${CX},26 ${CX + 2.6},${CY} ${CX},${CY + 12} ${CX - 2.6},${CY}`}
        style={{ transform: `rotate(${angle.toFixed(2)}deg)` }}
      />
      <circle className="work-gauge__hub" cx={CX} cy={CY} r={8.5} strokeWidth={1.5} />
      <circle className="work-gauge__pin" cx={CX} cy={CY} r={3} />
      {showReadout && (
        <>
          <text className="work-gauge__value" x={CX} y={141} textAnchor="middle">
            {open}
          </text>
          <text className="work-gauge__label" x={CX} y={160} textAnchor="middle">
            {WORKLOAD_ZONE_LABELS[zone]}
          </text>
        </>
      )}
    </svg>
  );
}
