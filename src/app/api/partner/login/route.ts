import { NextResponse } from "next/server";
import { toSafeProvider, verifyProviderLogin } from "@/lib/providers-store";
import { setProviderSessionCookie } from "@/lib/provider-auth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { providerLoginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = providerLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 400 });
    }
    const attempt = rateLimit(
      `login:partner:${clientKey(request)}:${parsed.data.email.toLowerCase()}`,
      15,
      10 * 60 * 1000,
    );
    if (!attempt.ok) return tooManyRequests(attempt.retryAfterSeconds);

    const provider = await verifyProviderLogin(parsed.data.email, parsed.data.password);
    if (!provider) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    await setProviderSessionCookie(provider.id);
    return NextResponse.json({ provider: toSafeProvider(provider) });
  } catch (e) {
    console.error("[partners] Login failed:", e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
