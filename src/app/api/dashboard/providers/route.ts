import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { syncTicket } from "@/lib/tickets";
import { deleteMechanic } from "@/lib/mechanics-store";
import {
  deleteProvider,
  getProviderById,
  getProviders,
  toSafeProvider,
  updateProviderStatus,
} from "@/lib/providers-store";
import { mechanicIdForProvider, syncProviderMechanic } from "@/lib/provider-publish";
import { revalidateProviderCaches } from "@/lib/revalidate";
import { providerActionSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requirePermission("partners", "view");
    const providers = await getProviders();
    return NextResponse.json(providers.map(toSafeProvider));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("partners", "edit");
    const parsed = providerActionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const provider = await getProviderById(parsed.data.id);
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    if (parsed.data.action === "reject") {
      if (provider.status === "approved") {
        return NextResponse.json(
          { error: "Provider is already approved — delete the account to remove them." },
          { status: 400 },
        );
      }
      const updated = await updateProviderStatus(provider.id, "rejected", {
        reviewNote: parsed.data.note,
      });
      await syncTicket("providerId", provider.id, "closed", parsed.data.note ?? "Rejected");
      await logAudit(
        agent,
        "provider.reject",
        "provider",
        provider.id,
        parsed.data.note ? { note: parsed.data.note } : undefined,
      );
      return NextResponse.json({ provider: updated });
    }

    if (provider.status === "approved") {
      return NextResponse.json({ error: "Already approved" }, { status: 400 });
    }

    let publishedId: string | undefined;
    if (provider.kind === "mechanic") {
      publishedId = provider.publishedId ?? mechanicIdForProvider(provider.id);
      await syncProviderMechanic({ ...toSafeProvider(provider), publishedId });
    }

    const updated = await updateProviderStatus(provider.id, "approved", { publishedId });
    await syncTicket("providerId", provider.id, "qualified", "Approved");
    await logAudit(agent, "provider.approve", "provider", provider.id, {
      kind: provider.kind,
      ...(publishedId ? { publishedId } : {}),
    });
    revalidateProviderCaches();
    return NextResponse.json({ provider: updated, publishedId });
  } catch (e) {
    return apiError(e);
  }
}

export async function DELETE(request: Request) {
  try {
    const agent = await requirePermission("partners", "delete");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    const provider = await getProviderById(id);
    if (!provider) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (provider.publishedId) await deleteMechanic(provider.publishedId);
    await deleteProvider(id);
    await logAudit(agent, "provider.delete", "provider", id, {
      business: provider.businessName,
    });
    revalidateProviderCaches();
    return NextResponse.json({ success: true });
  } catch (e) {
    return apiError(e);
  }
}
