import { NextRequest, NextResponse } from "next/server";
import { parseIDR } from "@/lib/idr";
import { appendTransaksi } from "@/lib/sheets";
import { formatTransaksiWAMessage, sendWAGroup } from "@/lib/wa";
import type {
  InputSource,
  Sumber,
  TipeTransaksi,
  Transaksi,
} from "@/types/finance";

function jakartaDateTime() {
  const now = new Date();
  const tanggal = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(now);
  const waktu = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  return { tanggal, waktu };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const now = jakartaDateTime();

    const sumber: Sumber = body.sumber === "Cash" ? "Cash" : "Bank";
    const tipe: TipeTransaksi =
      body.tipe === "Pemasukan" || body.tipe === "Tarik Tunai ATM"
        ? body.tipe
        : "Pengeluaran";
    const input: InputSource = body.input === "AI" ? "AI" : "Manual";

    const nominal = parseIDR(body.nominal);
    if (nominal <= 0) {
      return NextResponse.json(
        { error: "Nominal harus lebih dari 0" },
        { status: 400 }
      );
    }

    const tx: Transaksi = {
      tanggal:
        typeof body.tanggal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.tanggal)
          ? body.tanggal
          : now.tanggal,
      waktu:
        typeof body.waktu === "string" && /^\d{2}:\d{2}$/.test(body.waktu)
          ? body.waktu
          : now.waktu,
      sumber: tipe === "Tarik Tunai ATM" ? "Bank" : sumber,
      tipe,
      kategori:
        typeof body.kategori === "string" && body.kategori.trim()
          ? body.kategori.trim()
          : "Lainnya",
      nominal,
      biaya_admin: parseIDR(body.biaya_admin),
      keterangan:
        typeof body.keterangan === "string" ? body.keterangan.trim() : "",
      input,
    };

    const data = await appendTransaksi(tx);
    const waMessage = formatTransaksiWAMessage(tx, data.cashBalance);
    const wa = await sendWAGroup(waMessage);

    return NextResponse.json({ ...data, wa }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal menyimpan transaksi";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
