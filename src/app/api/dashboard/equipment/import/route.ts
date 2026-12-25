import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { upsertEquipment } from "@/lib/equipment-store";
import { specById } from "@/lib/imports/specs";
import { parseWorkbook, readUploadedFile } from "@/lib/imports/xlsx";
import { rowToEquipment } from "@/lib/imports/mappers";

/** POST — bulk import parts straight into the store (admin). */
export async function POST(request: Request) {
  try {
    const agent = await requirePermission("inventory", "edit");
    const spec = specById("equipment-store");
    if (!spec) return NextResponse.json({ error: "Unknown import type" }, { status: 400 });

    const buffer = await readUploadedFile(request);
    const rows = await parseWorkbook(buffer, spec);

    const errors: { row: number; column: string; message: string }[] = [];
    const payloads = [];
    for (const row of rows) {
      const mapped = rowToEquipment(row.values);
      if (!mapped.ok) {
        errors.push({ row: row.n, column: "", message: mapped.error });
      } else {
        payloads.push(mapped.data);
      }
    }

    if (errors.length) {
      return NextResponse.json(
        { error: "Some rows could not be imported.", errors, created: 0 },
        { status: 400 },
      );
    }

    for (const payload of payloads) {
      await upsertEquipment(payload);
    }
    await logAudit(agent, "equipment.import", "equipment", "-", {
      count: String(payloads.length),
    });

    return NextResponse.json({ created: payloads.length, errors: [] }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
