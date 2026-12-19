"use client";

import { useState } from "react";
import { CheckCircle2, PlusCircle } from "lucide-react";
import { formatIDR, parseIDR } from "@/lib/idr";
import type { Sumber, TipeTransaksi } from "@/types/finance";

const KATEGORI_OPTIONS = [
  "Sembako/Dapur",
  "Anak",
  "Rumah Tangga",
  "Jajan/Makan",
  "Transport",
  "Tagihan",
  "Lainnya",
  "Gaji",
  "Tarik Tunai",
];

interface ManualTransactionFormProps {
  defaultDate: string;
  onSubmit: (payload: {
    tanggal: string;
    sumber: Sumber;
    tipe: TipeTransaksi;
    kategori: string;
    nominal: number;
    biaya_admin: number;
    keterangan: string;
    input: "Manual";
  }) => Promise<void>;
}

export function ManualTransactionForm({
  defaultDate,
  onSubmit,
}: ManualTransactionFormProps) {
  const [tipe, setTipe] = useState<TipeTransaksi>("Pengeluaran");
  const [sumber, setSumber] = useState<Sumber>("Bank");
  const [nominalText, setNominalText] = useState("");
  const [adminText, setAdminText] = useState("");
  const [tanggal, setTanggal] = useState(defaultDate);
  const [kategori, setKategori] = useState("Belanja");
  const [keterangan, setKeterangan] = useState("");
  const [saving, setSaving] = useState(false);

  const parsedNominal = parseIDR(nominalText);

  function formatField(raw: string, setter: (v: string) => void) {
    const digits = raw.replace(/[^\d]/g, "");
    setter(digits ? formatIDR(Number.parseInt(digits, 10)) : "");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (parsedNominal <= 0) return;

    setSaving(true);
    try {
      await onSubmit({
        tanggal,
        sumber: tipe === "Tarik Tunai ATM" ? "Bank" : sumber,
        tipe,
        kategori:
          kategori.trim() ||
          (tipe === "Tarik Tunai ATM" ? "Tarik Tunai" : "Lainnya"),
        nominal: parsedNominal,
        biaya_admin: parseIDR(adminText),
        keterangan: keterangan.trim(),
        input: "Manual",
      });
      setNominalText("");
      setAdminText("");
      setKeterangan("");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Tipe
          </label>
          <select
            value={tipe}
            onChange={(e) => {
              const next = e.target.value as TipeTransaksi;
              setTipe(next);
              if (next === "Tarik Tunai ATM") {
                setSumber("Bank");
                setKategori("Tarik Tunai");
                if (keterangan === "Gaji ke Rekening Istri") setKeterangan("");
              } else if (next === "Pemasukan") {
                setSumber("Bank");
                if (
                  !kategori ||
                  kategori === "Belanja" ||
                  kategori === "Sembako/Dapur" ||
                  kategori === "Tarik Tunai"
                ) {
                  setKategori("Gaji");
                }
                if (!keterangan.trim()) {
                  setKeterangan("Gaji ke Rekening Istri");
                }
              } else {
                if (kategori === "Gaji" || kategori === "Tarik Tunai") {
                  setKategori("Belanja");
                }
                if (keterangan === "Gaji ke Rekening Istri") setKeterangan("");
              }
            }}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
          >
            <option value="Pengeluaran">Pengeluaran</option>
            <option value="Pemasukan">Pemasukan (Gaji ke Rekening Istri)</option>
            <option value="Tarik Tunai ATM">Tarik Tunai ATM</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Sumber
          </label>
          <select
            value={tipe === "Tarik Tunai ATM" ? "Bank" : sumber}
            disabled={tipe === "Tarik Tunai ATM"}
            onChange={(e) => setSumber(e.target.value as Sumber)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
          >
            <option value="Bank">Bank</option>
            <option value="Cash">Cash</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Nominal
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
              Rp
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={nominalText}
              onChange={(e) => formatField(e.target.value, setNominalText)}
              placeholder="0"
              className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-8 pr-2.5 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              required
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Biaya Admin
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
              Rp
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={adminText}
              onChange={(e) => formatField(e.target.value, setAdminText)}
              placeholder="0"
              className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-8 pr-2.5 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Tanggal
          </label>
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Kategori
          </label>
          <input
            type="text"
            list="manual-kategori-options"
            value={kategori}
            onChange={(e) => setKategori(e.target.value)}
            placeholder="Tagihan, Gaji, dll"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
          <datalist id="manual-kategori-options">
            {KATEGORI_OPTIONS.map((opt) => (
              <option key={opt} value={opt} />
            ))}
          </datalist>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          Keterangan
        </label>
        <input
          type="text"
          value={keterangan}
          onChange={(e) => setKeterangan(e.target.value)}
          placeholder="Contoh: Transfer listrik / Gaji bulanan"
          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={saving || parsedNominal <= 0}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
      >
        <PlusCircle className="h-4 w-4" />
        {saving ? "Menyimpan..." : "Simpan Transaksi"}
        {!saving && <CheckCircle2 className="h-4 w-4" />}
      </button>
    </form>
  );
}
