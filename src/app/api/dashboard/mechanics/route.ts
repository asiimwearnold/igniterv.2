import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import {
  deleteMechanic,
  getMechanics,
  upsertMechanic,
} from "@/lib/mechanics-store";
import { mechanicSchema } from "@/lib/validation";
import { revalidateProviderCaches } from "@/lib/revalidate";

export async function GET() {
  try {
    await requirePermission("partners", "view");
    return NextResponse.json(await getMechanics());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const agent = await requirePermission("partners", "edit");
    const body = await request.json();
    const parsed = mechanicSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid mechanic data" },
        { status: 400 },
      );
    }
    const item = await upsertMechanic({
      ...parsed.data,
      available: parsed.data.available ?? true,
      featured: parsed.data.featured ?? false,
    });
    await logAudit(agent, "mechanic.save", "mechanic", item.id, { garage: item.garage });
    revalidateProviderCaches();
    return NextResponse.json(item, { status: 201 });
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
    const ok = await deleteMechanic(id);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await logAudit(agent, "mechanic.delete", "mechanic", id);
    revalidateProviderCaches();
    return NextResponse.json({ success: true });
  } catch (e) {
    return apiError(e);
  }
}
