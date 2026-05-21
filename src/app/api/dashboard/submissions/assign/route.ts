import { NextResponse } from "next/server";
import { assignSubmission } from "@/lib/store";
import { requireAdmin } from "@/lib/auth";
import { z } from "zod";

const assignSchema = z.object({
  id: z.string().uuid(),
  agentId: z.string().nullable(),
});

export async function PATCH(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const updated = await assignSubmission(parsed.data.id, parsed.data.agentId);
    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 });
  }
}
