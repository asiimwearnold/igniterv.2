import { NextResponse } from "next/server";
import {
  deleteEquipment,
  getEquipment,
  upsertEquipment,
} from "@/lib/equipment-store";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { revalidateListingCaches } from "@/lib/revalidate";
import { equipmentSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requirePermission("equipment", "view");
    return NextResponse.json(await getEquipment());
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
    const agent = await requirePermission("equipment", "edit");
    const body = await request.json();
    const parsed = equipmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid equipment data" },
        { status: 400 },
      );
    }
    const item = await upsertEquipment(parsed.data);
    await logAudit(agent, "equipment.save", "equipment", item.id, { name: item.name });
    revalidateListingCaches();
    return NextResponse.json(item, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}

export async function DELETE(request: Request) {
  try {
    const agent = await requirePermission("equipment", "delete");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    const ok = await deleteEquipment(id);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await logAudit(agent, "equipment.delete", "equipment", id);
    revalidateListingCaches();
    return NextResponse.json({ success: true });
  } catch (e) {
    return apiError(e);
  }
}
