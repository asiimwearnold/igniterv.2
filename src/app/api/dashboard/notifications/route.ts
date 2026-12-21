import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAgent } from "@/lib/auth";
import { apiError } from "@/lib/api";
import {
  getNotificationsForRole,
  markNotificationsRead,
} from "@/lib/notifications-store";

const markSchema = z.object({
  id: z.string().optional(),
  all: z.boolean().optional(),
});

export async function GET() {
  try {
    const agent = await requireAgent();
    return NextResponse.json(await getNotificationsForRole(agent.role));
  } catch (e) {
    return apiError(e);
  }
}

export async function PATCH(request: Request) {
  try {
    const agent = await requireAgent();
    const parsed = markSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    await markNotificationsRead(agent.role, parsed.data.all ? undefined : parsed.data.id);
    return NextResponse.json(await getNotificationsForRole(agent.role));
  } catch (e) {
    return apiError(e);
  }
}
