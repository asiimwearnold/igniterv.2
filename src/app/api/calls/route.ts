import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { createCallSession } from "@/lib/calls-store";
import {
  getCustomerParty,
  resolveCustomerTarget,
  resolveMechanicTarget,
} from "@/lib/call-auth";
import { getSessionProvider } from "@/lib/provider-auth";
import { isDirectContactActive } from "@/lib/providers-store";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { callCreateSchema } from "@/lib/validation";

/** POST — start a call. Customer → subscribed mechanic, or mechanic → customer on a booking. */
export async function POST(request: Request) {
  try {
    const parsed = callCreateSchema.safeParse(await request.json().catch(() => ({})));
    const customer = await getCustomerParty();

    if (customer) {
      if (!parsed.success || !parsed.data.mechanicId) {
        return NextResponse.json({ error: "mechanicId is required" }, { status: 400 });
      }
      const gate = rateLimit(`call:c:${customer.id}`, 10, 60_000);
      if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
      const callee = await resolveMechanicTarget(parsed.data.mechanicId);
      const call = await createCallSession({
        caller: customer,
        callee,
        bookingId: parsed.data.bookingId,
      });
      return NextResponse.json({ call }, { status: 201 });
    }

    const provider = await getSessionProvider();
    if (provider) {
      if (provider.kind !== "mechanic") {
        return NextResponse.json(
          { error: "Only mechanics can call customers" },
          { status: 403 },
        );
      }
      if (!isDirectContactActive(provider)) {
        return NextResponse.json(
          { error: "Direct calls need an active subscription" },
          { status: 402 },
        );
      }
      if (!parsed.success || !parsed.data.bookingId) {
        return NextResponse.json({ error: "bookingId is required" }, { status: 400 });
      }
      const gate = rateLimit(`call:p:${provider.id}`, 10, 60_000);
      if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
      const callee = await resolveCustomerTarget(provider, parsed.data.bookingId);
      const call = await createCallSession({
        caller: { role: "provider", id: provider.id, name: provider.businessName },
        callee,
        bookingId: parsed.data.bookingId,
      });
      return NextResponse.json({ call }, { status: 201 });
    }

    return NextResponse.json({ error: "Sign in to start a call" }, { status: 401 });
  } catch (e) {
    const err = e as Error & { status?: number };
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    return apiError(e);
  }
}
