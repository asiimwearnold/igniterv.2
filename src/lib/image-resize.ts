/**
 * Client-side helpers for the sell flow's photos: shrink photos to a sane
 * upload size in the browser, then send them to the shared upload endpoint.
 */

/** Downscale an image File so its longest side is ≤ maxSide, as JPEG. */
export async function resizeImageFile(
  file: File,
  options: { maxSide?: number; quality?: number } = {},
): Promise<File> {
  const { maxSide = 1600, quality = 0.82 } = options;
  if (typeof document === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close?.();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (!blob) return file;
    const name = `${file.name.replace(/\.[^.]+$/, "") || "photo"}.jpg`;
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    // Unsupported format for createImageBitmap — let the server validate it.
    return file;
  }
}

/** Upload one photo to the shared endpoint; resolves to its public URL. */
export async function uploadSellPhoto(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/uploads", { method: "POST", body });
  const json = (await res.json().catch(() => ({}))) as { url?: unknown; error?: unknown };
  if (!res.ok || typeof json.url !== "string") {
    throw new Error(
      typeof json.error === "string" ? json.error : "Could not upload that photo.",
    );
  }
  return json.url;
}
