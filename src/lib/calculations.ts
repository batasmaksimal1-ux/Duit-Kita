import type { Transaksi } from "@/types/finance";

export function calculateCashBalance(
  saldoAwalCash: number,
  transaksi: Transaksi[]
): number {
  return transaksi.reduce((balance, item) => {
    if (item.tipe === "Tarik Tunai ATM") {
      return balance + item.nominal;
    }
    if (item.sumber === "Cash") {
      if (item.tipe === "Pemasukan") return balance + item.nominal;
      if (item.tipe === "Pengeluaran") {
        return balance - (item.nominal + item.biaya_admin);
      }
    }
    return balance;
  }, saldoAwalCash);
}

export function calculateSummary(transaksi: Transaksi[]) {
  let totalPemasukan = 0;
  let totalPengeluaran = 0;

  for (const item of transaksi) {
    if (item.tipe === "Pemasukan") {
      totalPemasukan += item.nominal;
    } else if (item.tipe === "Pengeluaran") {
      totalPengeluaran += item.nominal + item.biaya_admin;
    }
  }

  return {
    totalPemasukan,
    totalPengeluaran,
    selisih: totalPemasukan - totalPengeluaran,
  };
}

export interface CategoryBreakdownItem {
  kategori: string;
  total: number;
  persentase: number;
}

export function calculateCategoryBreakdown(
  transaksi: Transaksi[]
): CategoryBreakdownItem[] {
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const item of transaksi) {
    if (item.tipe !== "Pengeluaran") continue;
    const amount = item.nominal + item.biaya_admin;
    if (amount <= 0) continue;
    const key = item.kategori.trim() || "Lainnya";
    totals.set(key, (totals.get(key) ?? 0) + amount);
    grandTotal += amount;
  }

  if (grandTotal <= 0) return [];

  return Array.from(totals.entries())
    .map(([kategori, total]) => ({
      kategori,
      total,
      persentase: Math.round((total / grandTotal) * 1000) / 10,
    }))
    .sort((a, b) => b.total - a.total || a.kategori.localeCompare(b.kategori));
}

export function filterTransaksi(
  transaksi: Transaksi[],
  month: string, // YYYY-MM or "all"
  sumber: "Semua" | "Bank" | "Cash"
): Transaksi[] {
  return transaksi.filter((item) => {
    if (month !== "all" && !item.tanggal.startsWith(month)) return false;
    if (sumber !== "Semua" && item.sumber !== sumber) return false;
    return true;
  });
}
