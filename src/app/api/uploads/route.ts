import { NextResponse } from "next/server";
import { readImageUpload } from "@/lib/image-upload";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { saveUpload } from "@/lib/uploads-store";

/**
 * Shared photo upload used by the phone sell flow (and any other surface that
 * collects listing photos). Stores images under `<project>/uploads/sell` and
 * returns the served URL, which is what `imageUrls[]` on the sell request
 * stores.
 *
 * The declared MIME type is checked against the file's magic bytes (see
 * `readImageUpload`) so a renamed HTML/script file can never be saved as an
 * image.
 */
export async function POST(request: Request) {
  try {
    // Guest sell flow uploads here, so no auth: cap the write rate per IP.
    const gate = rateLimit(`uploads:${clientKey(request)}`, 40, 10 * 60 * 1000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const form = await request.formData().catch(() => null);
    const checked = await readImageUpload(form?.get("file"));
    if (!checked.ok) {
      return NextResponse.json({ error: checked.error }, { status: checked.status });
    }

    const filename = `sell-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${checked.ext}`;
    const url = await saveUpload("sell", filename, checked.buffer);

    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    console.error("[uploads] Failed to store upload:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
