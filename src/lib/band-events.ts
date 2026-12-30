/**
 * Window event fired when an admin changes the shared workload band backdrop
 * in Settings. The band listens and swaps its photo in place, so the change
 * shows without a reload. Pure module: safe to import from client components.
 */
export const BAND_BACKDROP_EVENT = "igniterv:band-backdrop";

/** Everything the band needs to render the shared photo. */
export type BandBackdropView = {
  /** Opaque photo URL. */
  url: string;
  /** Vertical crop focus, 0-100 (0 = top of the photo, 100 = bottom). */
  focus: number;
};

export type BandBackdropEventDetail = {
  /** Opaque photo URL, or null when the photo was removed. */
  url: string | null;
  /** Vertical crop focus; defaults to centred when omitted. */
  focus?: number;
};
