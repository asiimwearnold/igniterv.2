import { NextResponse } from "next/server";
import { getSessionAgent } from "@/lib/auth";

export async function GET() {
  const agent = await getSessionAgent();
  if (!agent) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    id: agent.id,
    name: agent.name,
    email: agent.email,
    role: agent.role,
  });
}
