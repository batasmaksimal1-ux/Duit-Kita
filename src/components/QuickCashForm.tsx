"use client";

import { useState } from "react";
import {
  Banknote,
  Car,
  CheckCircle2,
  Cookie,
  HeartPulse,
  Home,
  MoreHorizontal,
  ShoppingBag,
  Utensils,
} from "lucide-react";
import { formatIDR, parseIDR } from "@/lib/idr";

const QUICK_CATEGORIES = [
  { label: "Makan", icon: Utensils },
  { label: "Belanja", icon: ShoppingBag },
  { label: "Transport", icon: Car },
  { label: "Jajan", icon: Cookie },
  { label: "Rumah", icon: Home },
  { label: "Kesehatan", icon: HeartPulse },
  { label: "Lainnya", icon: MoreHorizontal },
];

const QUICK_AMOUNTS = [10000, 20000, 50000, 100000];

interface QuickCashFormProps {
  onSubmit: (payload: {
    sumber: "Cash";
    tipe: "Pengeluaran";
    kategori: string;
    nominal: number;
    biaya_admin: number;
    keterangan: string;
    input: "Manual";
  }) => Promise<void>;
}

export function QuickCashForm({ onSubmit }: QuickCashFormProps) {
  const [nominalText, setNominalText] = useState("");
  const [kategori, setKategori] = useState("Makan");
  const [keterangan, setKeterangan] = useState("");
  const [saving, setSaving] = useState(false);

  const parsedNominal = parseIDR(nominalText);

  function handleNominalChange(raw: string) {
    const digits = raw.replace(/[^\d]/g, "");
    if (!digits) {
      setNominalText("");
      return;
    }
    setNominalText(formatIDR(Number.parseInt(digits, 10)));
  }

  function addQuickAmount(delta: number) {
    const next = parsedNominal + delta;
    setNominalText(formatIDR(next));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (parsedNominal <= 0) return;

    setSaving(true);
    try {
      await onSubmit({
        sumber: "Cash",
        tipe: "Pengeluaran",
        kategori,
        nominal: parsedNominal,
        biaya_admin: 0,
        keterangan: keterangan.trim(),
        input: "Manual",
      });
      setNominalText("");
      setKeterangan("");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-700">
            Nominal Belanja Cash
          </label>
          {parsedNominal > 0 && (
            <button
              type="button"
              onClick={() => setNominalText("")}
              className="text-[11px] font-medium text-slate-400 hover:text-rose-600"
            >
              Reset
            </button>
          )}
        </div>
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
            Rp
          </span>
          <input
            type="text"
            inputMode="numeric"
            value={nominalText}
            onChange={(e) => handleNominalChange(e.target.value)}
            placeholder="0"
            className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-11 pr-4 text-lg font-extrabold text-slate-900 transition focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-emerald-100"
            required
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => addQuickAmount(amt)}
              className="tabular-nums rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95"
            >
              +{amt / 1000}rb
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
          Kategori Cepat
        </label>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_CATEGORIES.map(({ label, icon: Icon }) => {
            const active = kategori === label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setKategori(label)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  active
                    ? "bg-emerald-600 text-white shadow-xs shadow-emerald-600/30"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
          Keterangan
        </label>
        <input
          type="text"
          value={keterangan}
          onChange={(e) => setKeterangan(e.target.value)}
          placeholder="Contoh: Sayur & lauk di pasar"
          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-emerald-100"
        />
      </div>

      <button
        type="submit"
        disabled={saving || parsedNominal <= 0}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm shadow-emerald-600/25 transition hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Banknote className="h-4 w-4" />
        {saving ? "Menyimpan..." : "Simpan Belanja Cash"}
        {!saving && <CheckCircle2 className="h-4 w-4" />}
      </button>
    </form>
  );
}
