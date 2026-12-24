import { NextResponse } from "next/server";
import { getPublicMechanics } from "@/lib/mechanics-public";

export const revalidate = 60;

export async function GET() {
  try {
    const mechanics = await getPublicMechanics();
    return NextResponse.json(mechanics);
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
