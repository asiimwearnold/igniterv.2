import { NextResponse } from "next/server";
import { getApprovedProviders } from "@/lib/providers-store";

export const revalidate = 30;

export async function GET() {
  try {
    return NextResponse.json(await getApprovedProviders());
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
