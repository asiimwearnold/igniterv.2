import { readJson, updateJson } from "./json-db";
import { readImageUpload } from "./image-upload";
import { deleteUpload, saveUpload } from "./uploads-store";

/**
 * Shared backdrop photo for the workload band.
 *
 * One photo for the whole dashboard, replaced or removed by an admin in
 * Settings. Every caller (the dashboard layout, the preferences API, the
 * Settings panel) goes through this module and treats `url` as opaque.
 *
 * In v5 the upload side becomes its own media service: the bodies of these
 * functions become HTTP calls to that service and nothing outside this file
 * changes. Validation and file storage live here for the same reason.
 */
const FILE = "band-backdrop.json";
const KIND = "gauge" as const;
const UPLOAD_PREFIX = `/api/uploads/${KIND}/`;

export type BandBackdrop = {
  /** Opaque URL rendered in the band (today /api/uploads/gauge/<file>). */
  url: string;
  /**
   * Vertical crop focus, 0-100. The band is much wider than a photo (about
   * 5:1 against a 16:9 photo), so only a slice of the photo's height fills
   * the card: 0 shows the top, 100 the bottom, 50 the centre. The admin
   * slides it to the slice with the dial and the needle. A new photo starts
   * centred.
   */
  focus: number;
  updatedAt: string;
  updatedBy: string;
};

export const DEFAULT_BACKDROP_FOCUS = 50;

type Stored = { backdrop: BandBackdrop | null };
const empty = (): Stored => ({ backdrop: null });

/** Records written before focus existed read as centred; anything out of
 * range or non-numeric snaps back to the default. */
function clampFocus(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_BACKDROP_FOCUS;
  return Math.min(100, Math.max(0, Math.round(n)));
}

export async function getBandBackdrop(): Promise<BandBackdrop | null> {
  const data = await readJson<Stored>(FILE, empty);
  const backdrop = data?.backdrop;
  return backdrop && typeof backdrop.url === "string"
    ? { ...backdrop, focus: clampFocus(backdrop.focus) }
    : null;
}

export type PutBackdropResult =
  | { ok: true; backdrop: BandBackdrop }
  | { ok: false; status: number; error: string };

/** Validate and store a new photo, then drop the file it replaces. */
export async function putBandBackdrop(
  file: unknown,
  actor: { id: string },
): Promise<PutBackdropResult> {
  const checked = await readImageUpload(file);
  if (!checked.ok) return checked;

  const filename = `band-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${checked.ext}`;
  const url = await saveUpload(KIND, filename, checked.buffer);
  const next: BandBackdrop = {
    url,
    focus: DEFAULT_BACKDROP_FOCUS,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.id,
  };

  const swap: { replaced: string | null } = { replaced: null };
  await updateJson<Stored>(FILE, empty, (data) => {
    swap.replaced = data.backdrop?.url ?? null;
    return { backdrop: next };
  });
  if (swap.replaced && swap.replaced !== url) await removeStoredFile(swap.replaced);
  return { ok: true, backdrop: next };
}

/** Move the crop focus of the stored photo. Returns null when none is set. */
export async function setBandBackdropFocus(
  focus: number,
  actor: { id: string },
): Promise<BandBackdrop | null> {
  const next = clampFocus(focus);
  const moved: { backdrop: BandBackdrop | null } = { backdrop: null };
  await updateJson<Stored>(FILE, empty, (data) => {
    const current = data.backdrop;
    if (!current || typeof current.url !== "string") return { backdrop: null };
    moved.backdrop = {
      ...current,
      focus: next,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.id,
    };
    return { backdrop: moved.backdrop };
  });
  return moved.backdrop;
}

/** Remove the photo; the band falls back to each agent's car artwork. */
export async function clearBandBackdrop(): Promise<void> {
  const swap: { removed: string | null } = { removed: null };
  await updateJson<Stored>(FILE, empty, (data) => {
    swap.removed = data.backdrop?.url ?? null;
    return { backdrop: null };
  });
  if (swap.removed) await removeStoredFile(swap.removed);
}

/**
 * Delete the file behind a URL this store wrote. A URL from somewhere else
 * (a future media service on its own origin) is left alone: that service owns
 * its files.
 */
async function removeStoredFile(url: string): Promise<void> {
  if (!url.startsWith(UPLOAD_PREFIX)) return;
  await deleteUpload(KIND, url.slice(UPLOAD_PREFIX.length));
}
