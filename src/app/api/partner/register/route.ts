import { NextResponse } from "next/server";
import { registerProvider, toSafeProvider } from "@/lib/providers-store";
import { setProviderSessionCookie } from "@/lib/provider-auth";
import { getSessionCustomer } from "@/lib/customer-auth";
import { addSubmission } from "@/lib/store";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { providerKindLabels, providerServiceOptions } from "@/lib/types";
import { providerRegisterSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const gate = rateLimit(`register:partner:${clientKey(request)}`, 10, 10 * 60 * 1000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const body = await request.json();
    const parsed = providerRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid partner details" },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const allowed = providerServiceOptions[d.kind];
    if (!d.services.every((s) => allowed.includes(s))) {
      return NextResponse.json(
        { error: `Choose services that match a ${providerKindLabels[d.kind]}.` },
        { status: 400 },
      );
    }

    // Registering while signed in to a customer account links the two so the
    // reseller portal can appear inside their account.
    const sessionCustomer = await getSessionCustomer().catch(() => null);

    const provider = await registerProvider({
      kind: d.kind,
      businessName: d.businessName,
      contactName: d.contactName,
      email: d.email,
      phone: d.phone,
      location: d.location,
      description: d.description || undefined,
      services: d.services,
      priceFrom: d.priceFrom,
      password: d.password,
      customerId: sessionCustomer?.id,
    });

    await setProviderSessionCookie(provider.id);

    await addSubmission({
      type: "provider_application",
      role: "partner",
      name: d.contactName,
      phone: d.phone,
      email: d.email,
      message: `Applied to join as ${providerKindLabels[d.kind]} — ${d.businessName} (${d.location}).`,
      metadata: {
        providerId: provider.id,
        kind: d.kind,
        business: d.businessName,
      },
      source: "website",
    });

    return NextResponse.json(
      {
        provider: toSafeProvider(provider),
        reference: provider.id.slice(0, 8).toUpperCase(),
      },
      { status: 201 },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error";
    const status = msg.includes("already exists") ? 409 : 500;
    if (status === 500) console.error("[partners] Register failed:", e);
    return NextResponse.json({ error: msg }, { status });
  }
}
