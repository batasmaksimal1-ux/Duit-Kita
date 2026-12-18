import { NextRequest, NextResponse } from "next/server";
import { parseIDR } from "@/lib/idr";
import { setSaldoAwalCash } from "@/lib/sheets";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { saldoAwalCash?: unknown };
    const amount = parseIDR(body.saldoAwalCash);
    const data = await setSaldoAwalCash(amount);
    return NextResponse.json(data);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal menyimpan saldo awal";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
