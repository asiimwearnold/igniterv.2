import { NextResponse } from "next/server";
import { getMechanics } from "@/lib/mechanics-store";

export const revalidate = 60;

export async function GET() {
  try {
    const mechanics = await getMechanics();
    return NextResponse.json(mechanics);
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
