"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Workload } from "@/lib/workload";
import { gaugeTheme, type GaugeThemeSlug } from "@/lib/gauge-themes";
import {
  BAND_BACKDROP_EVENT,
  type BandBackdropEventDetail,
  type BandBackdropView,
} from "@/lib/band-events";
import GaugeKnob from "./GaugeKnob";

/**
 * Workload band: the wide card between the app bar and the page head.
 *
 * It is a stage, stacked so the numbers can sit on top of the artwork:
 *
 *   z0  backdrop  the theme's speedometer art (opaque SVG), with the CSS
 *                 plate underneath as the fallback while it paints. When an
 *                 admin has uploaded a shared photo, the photo is the base
 *                 of the card and the theme's marks (transparent overlay.svg)
 *                 float over it, so the real car reads as the plane behind
 *   z1  scrim     vignette and the zone glow; buys the left third some quiet
 *                 for the numbers (lighter over a photo, so the photo stays
 *                 visible across the whole card)
 *   z2  depth     inner shadow and top highlight
 *   z3  data      the workload numbers (next step) and the theme knob, which
 *                 turns to frosted glass over a photo
 *
 * The knob on the right picks the car logo and the marks over the backdrop
 * are that logo's gauge, so the badge on the knob always matches the dial.
 * The pick is saved per agent, so it sticks across sessions. The photo is one
 * for the whole dashboard, set by an admin in Settings: the band reads it on
 * the server for first paint and listens for changes made while it is open.
 * The band tints itself from `workload.zone` (`data-zone`), and its boxes do
 * not depend on the payload, so nothing shifts when the numbers arrive.
 */
export default function WorkloadBand({
  workload,
  initialTheme,
  initialBackdrop,
}: {
  workload: Workload | null;
  /** Stored theme slug for the signed-in agent (the layout reads it). */
  initialTheme?: string;
  /** Shared backdrop photo (URL + vertical crop focus), or null when none is set. */
  initialBackdrop?: BandBackdropView | null;
}) {
  const [theme, setTheme] = useState<GaugeThemeSlug>(() => gaugeTheme(initialTheme).slug);
  const [backdrop, setBackdrop] = useState<BandBackdropView | null>(
    () => initialBackdrop ?? null,
  );
  // URL that failed to load: fall back to the theme art rather than an empty
  // frame (another admin replaced the file while this tab was open).
  const [broken, setBroken] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Writes run one at a time and always carry the newest pick, so fast clicks
  // are never dropped and cannot land out of order.
  const desired = useRef<GaugeThemeSlug | null>(null);
  const writing = useRef(false);
  const active = gaugeTheme(theme);
  const photo = backdrop && backdrop.url !== broken ? backdrop.url : null;
  const focus = backdrop?.focus ?? 50;

  // Settings announces uploads, removals and focus moves; swap in place.
  useEffect(() => {
    function onBackdrop(event: Event) {
      const detail = (event as CustomEvent<BandBackdropEventDetail>).detail;
      setBackdrop(detail?.url ? { url: detail.url, focus: detail.focus ?? 50 } : null);
      setBroken(null);
    }
    window.addEventListener(BAND_BACKDROP_EVENT, onBackdrop);
    return () => window.removeEventListener(BAND_BACKDROP_EVENT, onBackdrop);
  }, []);

  function choose(next: GaugeThemeSlug) {
    if (next === theme) return;
    setTheme(next);
    setNotice(null);
    desired.current = next;
    void flush();
  }

  async function flush() {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    try {
      while (desired.current) {
        const target = desired.current;
        desired.current = null;
        const res = await fetch("/api/dashboard/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ theme: target }),
        });
        if (!res.ok) throw new Error("Save failed");
      }
    } catch {
      desired.current = null;
      // The server still holds the last theme it accepted: read it back so the
      // knob shows what a reload will show.
      try {
        const res = await fetch("/api/dashboard/preferences");
        if (res.ok) {
          const json = (await res.json()) as { theme?: string };
          setTheme(gaugeTheme(json.theme).slug);
        }
      } catch {
        // Offline: keep the optimistic value, the notice explains it.
      }
      setNotice("Could not save the gauge theme");
      window.setTimeout(() => setNotice(null), 4000);
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  return (
    <section
      id="workload-band"
      className={`work-band work-band--art${photo ? " work-band--photo" : ""}`}
      data-zone={workload?.zone}
      data-theme={active.slug}
      // The band shows a wide slice of the photo; the admin's focus picks
      // which slice. Read by band.css as object-position on the photo.
      style={{ "--photo-focus": `${focus}%` } as CSSProperties}
      role="region"
      aria-label="Workload"
      tabIndex={-1}
    >
      <div className="work-band__backdrop" aria-hidden="true">
        <div className="work-band__plate" />
        {photo ? (
          <>
            <Image
              key={photo}
              className="work-band__art"
              src={photo}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 768px) 100vw, 1240px"
              onError={() => setBroken(photo)}
            />
            {/* The theme's marks only: they float in front of the photo. */}
            <Image
              key={`${active.slug}-overlay`}
              className="work-band__overlay"
              src={active.overlay}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 768px) 100vw, 1240px"
            />
          </>
        ) : (
          <Image
            key={active.slug}
            className="work-band__art"
            src={active.backdrop}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 1240px"
          />
        )}
      </div>
      <div className="work-band__scrim" aria-hidden="true" />
      <div className="work-band__depth" aria-hidden="true" />
      <div className="work-band__data">
        {notice ? (
          <p className="work-band__note" role="status">
            {notice}
          </p>
        ) : null}
        <GaugeKnob value={active.slug} onChange={choose} busy={saving} />
      </div>
    </section>
  );
}
