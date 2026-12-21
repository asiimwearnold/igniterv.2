import { NextResponse } from "next/server";
import { requireProvider } from "@/lib/provider-auth";
import { syncProviderMechanic } from "@/lib/provider-publish";
import { updateProviderProfile } from "@/lib/providers-store";
import { revalidateProviderCaches } from "@/lib/revalidate";
import { providerServiceOptions } from "@/lib/types";
import { providerUpdateSchema } from "@/lib/validation";

export async function GET() {
  try {
    const provider = await requireProvider();
    return NextResponse.json({ provider });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const provider = await requireProvider();
    const parsed = providerUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid profile details" },
        { status: 400 },
      );
    }
    const d = parsed.data;
    const allowed = providerServiceOptions[provider.kind];
    if (!d.services.every((s) => allowed.includes(s))) {
      return NextResponse.json(
        { error: "Choose services that match your partner type." },
        { status: 400 },
      );
    }

    const updated = await updateProviderProfile(provider.id, {
      businessName: d.businessName,
      contactName: d.contactName,
      phone: d.phone,
      location: d.location,
      description: d.description || undefined,
      services: d.services,
      priceFrom: d.priceFrom,
      resubmit: d.action === "resubmit",
    });
    if (!updated) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    // Keep the public directory entry in step with an approved mechanic's edits.
    if (updated.kind === "mechanic" && updated.status === "approved") {
      await syncProviderMechanic(updated);
      revalidateProviderCaches();
    }

    return NextResponse.json({ provider: updated });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    console.error("[partners] Account update failed:", e);
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}
