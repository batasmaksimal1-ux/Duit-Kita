export type Sumber = "Bank" | "Cash";

export type MetodeBayar = "Cash" | "Transfer" | "QRIS";

export type TipeTransaksi = "Pengeluaran" | "Pemasukan" | "Tarik Tunai ATM";

export type InputSource = "AI" | "Manual";

export interface Transaksi {
  rowIndex?: number;
  tanggal: string; // YYYY-MM-DD
  waktu: string; // HH:mm
  sumber: Sumber;
  tipe: TipeTransaksi;
  kategori: string;
  nominal: number;
  biaya_admin: number;
  keterangan: string;
  input: InputSource;
}

export interface ScanResult {
  tipe: TipeTransaksi;
  sumber: Sumber;
  metode_bayar?: MetodeBayar;
  nominal: number;
  biaya_admin: number;
  tanggal: string;
  kategori: string;
  keterangan: string;
}

export interface DashboardData {
  saldoAwalCash: number;
  cashBalance: number;
  transaksi: Transaksi[];
}
