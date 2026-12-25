import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { addHostApplications } from "@/lib/host-store";
import { specById } from "@/lib/imports/specs";
import { parseWorkbook, readUploadedFile } from "@/lib/imports/xlsx";
import { rowToHost } from "@/lib/imports/mappers";

/** POST — bulk import host fleet applications (admin). */
export async function POST(request: Request) {
  try {
    const agent = await requirePermission("hosts", "edit");
    const spec = specById("host-fleet");
    if (!spec) return NextResponse.json({ error: "Unknown import type" }, { status: 400 });

    const buffer = await readUploadedFile(request);
    const rows = await parseWorkbook(buffer, spec);

    const errors: { row: number; column: string; message: string }[] = [];
    const inputs = [];
    for (const row of rows) {
      const mapped = rowToHost(row.values);
      if (!mapped.ok) {
        errors.push({ row: row.n, column: "", message: mapped.error });
      } else {
        inputs.push(mapped.data);
      }
    }

    if (errors.length) {
      return NextResponse.json(
        { error: "Some host applications could not be imported.", errors, created: 0 },
        { status: 400 },
      );
    }

    const created = await addHostApplications(inputs);
    await logAudit(agent, "host.import", "host", "-", { count: String(created.length) });

    return NextResponse.json({ created: created.length, errors: [] }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
