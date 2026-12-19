import { formatIDR } from "@/lib/idr";
import type { Transaksi } from "@/types/finance";

export interface WAResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

export async function sendWAGroup(message: string): Promise<WAResult> {
  const url = (process.env.WA_API_URL ?? "").trim();
  const token = (process.env.WA_API_TOKEN ?? "").trim();
  const groupId = (process.env.WA_GROUP_ID ?? "").trim();

  if (!url || !token || !groupId) {
    return { sent: false, skipped: true };
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        target: groupId,
        message,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { sent: false, error: `WA API ${res.status}: ${text}` };
    }

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "WA fetch error",
    };
  }
}

export function formatTransaksiWAMessage(
  tx: Transaksi,
  sisaCash: number
): string {
  const ket = tx.keterangan?.trim() || "-";
  return `[${tx.tipe} - ${tx.sumber}] Rp${formatIDR(tx.nominal)} (${tx.kategori}: ${ket}) | Sisa Cash: Rp${formatIDR(sisaCash)}`;
}

export function formatRecapWAMessage(params: {
  monthLabel: string;
  totalPemasukan: number;
  totalPengeluaran: number;
  selisih: number;
  sisaCash: number;
  jumlahTransaksi: number;
  posTerbesar?: {
    kategori: string;
    total: number;
    persentase: number;
  } | null;
}): string {
  const {
    monthLabel,
    totalPemasukan,
    totalPengeluaran,
    selisih,
    sisaCash,
    jumlahTransaksi,
    posTerbesar,
  } = params;
  const posLine = posTerbesar
    ? `Pos Belanja Terbesar: ${posTerbesar.kategori} (Rp${formatIDR(posTerbesar.total)} / ${posTerbesar.persentase}%)`
    : "Pos Belanja Terbesar: -";
  return [
    `*Rekap Keuangan Keluarga (${monthLabel})*`,
    `Pemasukan: Rp${formatIDR(totalPemasukan)}`,
    `Pengeluaran: Rp${formatIDR(totalPengeluaran)}`,
    `Selisih: Rp${formatIDR(selisih)}`,
    posLine,
    `Sisa Cash: Rp${formatIDR(sisaCash)}`,
    `Total Catatan: ${jumlahTransaksi} transaksi`,
  ].join("\n");
}
