import { NextResponse } from "next/server";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { saveUpload } from "@/lib/uploads-store";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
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

/**
 * Shared photo upload used by the phone sell flow (and any other surface that
 * collects listing photos). Stores images under `<project>/uploads/sell` and
 * returns the served URL, which is what `imageUrls[]` on the sell request
 * stores.
 *
 * The declared MIME type is checked against the file's magic bytes so a
 * renamed HTML/script file can never be saved as an image.
 */
export async function POST(request: Request) {
  try {
    // Guest sell flow uploads here, so no auth — cap the write rate per IP.
    const gate = rateLimit(`uploads:${clientKey(request)}`, 40, 10 * 60 * 1000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }
    const rule = ALLOWED[file.type];
    if (!rule) {
      return NextResponse.json(
        { error: "Only JPG, PNG or WebP images are allowed." },
        { status: 400 },
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Photo is too large (max 5 MB)." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!rule.magic(buffer)) {
      return NextResponse.json(
        { error: "That file is not a valid image." },
        { status: 400 },
      );
    }

    const filename = `sell-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${rule.ext}`;
    const url = await saveUpload("sell", filename, buffer);

    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    console.error("[uploads] Failed to store upload:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
