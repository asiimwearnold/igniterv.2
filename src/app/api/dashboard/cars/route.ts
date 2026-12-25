import { NextResponse } from "next/server";
import { deleteCar, getCars, upsertCar } from "@/lib/cars-store";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import {
  buildInspection,
  evaluateInspection,
  inspectionGateError,
} from "@/lib/inspection-standard";
import { revalidateListingCaches } from "@/lib/revalidate";
import { carSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requirePermission("inventory", "view");
    return NextResponse.json(await getCars());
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
    const agent = await requirePermission("inventory", "edit");
    const body = await request.json();
    const parsed = carSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid car data" }, { status: 400 });
    }
    const data = parsed.data;

    // Server derives the inspection score from the checklist — never trust a typed score.
    if (data.inspection) {
      data.inspection = buildInspection({
        inspectedBy: data.inspection.inspectedBy,
        inspectedAt: data.inspection.inspectedAt,
        items: data.inspection.items,
        notes: data.inspection.notes,
      });
    }

    // Inspection gate: a listed (available) car must meet the Ignite RV standard.
    if (data.available !== false) {
      const evaluation = evaluateInspection(data.inspection);
      if (!evaluation.ok) {
        return NextResponse.json(
          {
            error: `Cannot list this car — ${inspectionGateError(evaluation)}`,
            evaluation,
          },
          { status: 400 },
        );
      }
    }

    const car = await upsertCar(data);
    await logAudit(agent, "car.save", "car", car.id, { name: car.name });
    revalidateListingCaches();
    return NextResponse.json(car, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}

export async function DELETE(request: Request) {
  try {
    const agent = await requirePermission("inventory", "delete");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    const ok = await deleteCar(id);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await logAudit(agent, "car.delete", "car", id);
    revalidateListingCaches();
    return NextResponse.json({ success: true });
  } catch (e) {
    return apiError(e);
  }
}
