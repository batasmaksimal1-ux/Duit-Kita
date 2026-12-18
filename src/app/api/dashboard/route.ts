import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/sheets";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getDashboardData();
    return NextResponse.json(data);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memuat data Google Sheets";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
