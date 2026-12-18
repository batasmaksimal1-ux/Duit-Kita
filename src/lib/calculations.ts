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
