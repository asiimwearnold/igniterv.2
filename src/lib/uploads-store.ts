import { promises as fs } from "fs";
import path from "path";

/**
 * Runtime upload storage. Files live in `<project>/uploads/<kind>/` (gitignored)
 * and are served by the `/api/uploads/[...path]` route handler. Keeping them
 * out of `public/` means an upload written after `next build` is served
 * immediately in production too (Next only serves the public files it knew at
 * startup).
 */
const ROOT = path.join(process.cwd(), "uploads");
const KINDS = new Set(["sell", "cars", "gauge"]);
const NAME_RE = /^[a-z0-9][a-z0-9._-]{3,80}$/i;

export type UploadKind = "sell" | "cars" | "gauge";

export async function saveUpload(
  kind: UploadKind,
  filename: string,
  data: Buffer,
): Promise<string> {
  const dir = path.join(ROOT, kind);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, filename), data);
  return `/api/uploads/${kind}/${filename}`;
}

/** Remove one stored file. Missing files are ignored (removal is idempotent). */
export async function deleteUpload(kind: UploadKind, filename: string): Promise<void> {
  if (!NAME_RE.test(filename)) return;
  try {
    await fs.unlink(path.join(ROOT, kind, filename));
  } catch {
    // Already gone, or never written: nothing left to reclaim.
  }
}

export async function readUpload(kind: string, filename: string): Promise<Buffer | null> {
  if (!KINDS.has(kind) || !NAME_RE.test(filename)) return null;
  try {
    return await fs.readFile(path.join(ROOT, kind, filename));
  } catch {
    return null;
  }
}

export function uploadContentType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  return "application/octet-stream";
}
