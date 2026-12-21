import { NextResponse } from "next/server";
import { getEquipment } from "@/lib/equipment-store";

export const revalidate = 60;

export async function GET() {
  try {
    const equipment = await getEquipment();
    return NextResponse.json(equipment);
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
