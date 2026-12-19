import { NextRequest, NextResponse } from "next/server";
import {
  calculateCategoryBreakdown,
  calculateSummary,
  filterTransaksi,
} from "@/lib/calculations";
import { getDashboardData } from "@/lib/sheets";
import { formatRecapWAMessage, sendWAGroup } from "@/lib/wa";

function formatMonthLabel(month: string): string {
  if (month === "all") return "Semua Bulan";
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return month;
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(new Date(y, m - 1, 1));
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { month?: string };
    const defaultMonth = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
    })
      .format(new Date())
      .slice(0, 7);
    const month = body.month?.trim() || defaultMonth;

    const data = await getDashboardData();
    const filtered = filterTransaksi(data.transaksi, month, "Semua");
    const summary = calculateSummary(filtered);
    const breakdown = calculateCategoryBreakdown(filtered);

    const message = formatRecapWAMessage({
      monthLabel: formatMonthLabel(month),
      totalPemasukan: summary.totalPemasukan,
      totalPengeluaran: summary.totalPengeluaran,
      selisih: summary.selisih,
      sisaCash: data.cashBalance,
      jumlahTransaksi: filtered.length,
      posTerbesar: breakdown[0] ?? null,
    });

    const wa = await sendWAGroup(message);
    return NextResponse.json({ wa, message });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mengirim rekap WA";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
