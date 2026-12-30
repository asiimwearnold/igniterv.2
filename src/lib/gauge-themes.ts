/**
 * Gauge themes for the workload band.
 *
 * A theme is three images under /public/gauge/<slug>/: the speedometer that
 * fills the band, the dial marks on a transparent ground (laid over a shared
 * backdrop photo when an admin uploads one) and the badge that sits on the
 * knob face. The knob selects one; the choice is stored per agent as
 * `Agent.theme`.
 *
 * The files come from `scripts/generate-gauge-art.mjs`. The badges are
 * simplified monochrome marks drawn for the internal staff UI and are not
 * official manufacturer artwork: review before any public launch.
 */

export type GaugeThemeSlug = "toyota" | "mercedes" | "subaru";

export type GaugeTheme = {
  slug: GaugeThemeSlug;
  /** Badge name: knob announcement and radio label. */
  label: string;
  /** Backdrop path under /public, rendered with next/image fill. */
  backdrop: string;
  /** Transparent marks path under /public, laid over a photo backdrop. */
  overlay: string;
  /** Badge path under /public, shown on the knob face. */
  logo: string;
};

const TOYOTA: GaugeTheme = {
  slug: "toyota",
  label: "Toyota",
  backdrop: "/gauge/toyota/backdrop.svg",
  overlay: "/gauge/toyota/overlay.svg",
  logo: "/gauge/toyota/logo.svg",
};

const MERCEDES: GaugeTheme = {
  slug: "mercedes",
  label: "Mercedes-Benz",
  backdrop: "/gauge/mercedes/backdrop.svg",
  overlay: "/gauge/mercedes/overlay.svg",
  logo: "/gauge/mercedes/logo.svg",
};

const SUBARU: GaugeTheme = {
  slug: "subaru",
  label: "Subaru",
  backdrop: "/gauge/subaru/backdrop.svg",
  overlay: "/gauge/subaru/overlay.svg",
  logo: "/gauge/subaru/logo.svg",
};

export const GAUGE_THEMES: readonly GaugeTheme[] = [TOYOTA, MERCEDES, SUBARU];

export const DEFAULT_GAUGE_THEME: GaugeThemeSlug = TOYOTA.slug;

export function isGaugeTheme(value: unknown): value is GaugeThemeSlug {
  return GAUGE_THEMES.some((theme) => theme.slug === value);
}

/** Resolve a stored slug to its theme. Unknown or missing slugs fall back. */
export function gaugeTheme(slug: string | null | undefined): GaugeTheme {
  return GAUGE_THEMES.find((theme) => theme.slug === slug) ?? TOYOTA;
}
