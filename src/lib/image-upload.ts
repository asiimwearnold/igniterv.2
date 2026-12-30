/**
 * Image upload validation shared by the public sell upload and the dashboard
 * media routes.
 *
 * The declared MIME type is checked against the file's magic bytes so a
 * renamed HTML/script file can never be saved as an image.
 */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type ImageRule = { ext: string; magic: (b: Buffer) => boolean };

const ALLOWED: Record<string, ImageRule> = {
  "image/jpeg": {
    ext: "jpg",
    magic: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  "image/png": {
    ext: "png",
    magic: (b) =>
      b.length > 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47 &&
      b[4] === 0x0d &&
      b[5] === 0x0a &&
      b[6] === 0x1a &&
      b[7] === 0x0a,
  },
  "image/webp": {
    ext: "webp",
    magic: (b) =>
      b.length > 12 &&
      b.toString("ascii", 0, 4) === "RIFF" &&
      b.toString("ascii", 8, 12) === "WEBP",
  },
};

export type ImageCheck =
  | { ok: true; buffer: Buffer; ext: string }
  | { ok: false; status: number; error: string };

/** Validate one uploaded image field: type, size, then magic bytes. */
export async function readImageUpload(file: unknown): Promise<ImageCheck> {
  if (!(file instanceof File)) {
    return { ok: false, status: 400, error: "Missing file" };
  }
  const rule = ALLOWED[file.type];
  if (!rule) {
    return { ok: false, status: 400, error: "Only JPG, PNG or WebP images are allowed." };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, status: 400, error: "Photo is too large (max 5 MB)." };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!rule.magic(buffer)) {
    return { ok: false, status: 400, error: "That file is not a valid image." };
  }
  return { ok: true, buffer, ext: rule.ext };
}
