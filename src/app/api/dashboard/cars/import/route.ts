import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { upsertCar } from "@/lib/cars-store";
import { specById } from "@/lib/imports/specs";
import { parseWorkbook, readUploadedFile } from "@/lib/imports/xlsx";
import { rowToCar } from "@/lib/imports/mappers";
import { revalidateListingCaches } from "@/lib/revalidate";

/** POST — bulk import Ignite fleet cars (admin). */
export async function POST(request: Request) {
  try {
    const agent = await requirePermission("inventory", "edit");
    const spec = specById("fleet-cars");
    if (!spec) return NextResponse.json({ error: "Unknown import type" }, { status: 400 });

    const buffer = await readUploadedFile(request);
    const rows = await parseWorkbook(buffer, spec);

    const errors: { row: number; column: string; message: string }[] = [];
    const payloads = [];
    for (const row of rows) {
      const mapped = rowToCar(row.values);
      if (!mapped.ok) {
        errors.push({ row: row.n, column: "", message: mapped.error });
      } else {
        payloads.push(mapped.data);
      }
    }

    if (errors.length) {
      return NextResponse.json(
        { error: "Some cars could not be imported.", errors, created: 0 },
        { status: 400 },
      );
    }

    for (const payload of payloads) {
      await upsertCar(payload);
    }
    await logAudit(agent, "car.import", "car", "-", { count: String(payloads.length) });
    revalidateListingCaches();

    return NextResponse.json({ created: payloads.length, errors: [] }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
