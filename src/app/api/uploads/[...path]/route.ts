import { NextResponse } from "next/server";
import { readUpload, uploadContentType } from "@/lib/uploads-store";

/**
 * Serves runtime-uploaded photos (`/api/uploads/sell/<file>`,
 * `/api/uploads/cars/<file>`). Read-only, path-validated, long-lived cache.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  if (!Array.isArray(path) || path.length !== 2) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const [kind, filename] = path;
  const data = await readUpload(kind, filename);
  if (!data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": uploadContentType(filename),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
