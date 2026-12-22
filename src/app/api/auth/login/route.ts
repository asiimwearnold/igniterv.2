import { NextResponse } from "next/server";
import { verifyAgentLogin } from "@/lib/agents";
import { setSessionCookie } from "@/lib/auth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const attempt = rateLimit(
      `login:staff:${clientKey(request)}:${parsed.data.email.toLowerCase()}`,
      15,
      10 * 60 * 1000,
    );
    if (!attempt.ok) return tooManyRequests(attempt.retryAfterSeconds);

    const agent = await verifyAgentLogin(
      parsed.data.email,
      parsed.data.password,
    );

    if (!agent) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 },
      );
    }

    await setSessionCookie(agent.id);
    return NextResponse.json({
      success: true,
      agent: { id: agent.id, name: agent.name, email: agent.email, role: agent.role },
    });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
