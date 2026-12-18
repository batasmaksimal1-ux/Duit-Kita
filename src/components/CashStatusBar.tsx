"use client";

import { useState } from "react";
import { LogOut, Pencil, RefreshCw, Wallet, X } from "lucide-react";
import { formatIDR, parseIDR } from "@/lib/idr";

interface CashStatusBarProps {
  cashBalance: number;
  saldoAwalCash: number;
  pinEnabled: boolean;
  onUpdateSaldoAwal: (amount: number) => Promise<void>;
  onRefresh: () => Promise<void>;
  onLogout: () => Promise<void>;
  refreshing: boolean;
}

export function CashStatusBar({
  cashBalance,
  saldoAwalCash,
  pinEnabled,
  onUpdateSaldoAwal,
  onRefresh,
  onLogout,
  refreshing,
}: CashStatusBarProps) {
  const [editing, setEditing] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [saving, setSaving] = useState(false);

  function openEditor() {
    setInputVal(saldoAwalCash > 0 ? formatIDR(saldoAwalCash) : "");
    setEditing((v) => !v);
  }

  function handleInputChange(raw: string) {
    const digits = raw.replace(/[^\d]/g, "");
    if (!digits) {
      setInputVal("");
      return;
    }
    setInputVal(formatIDR(Number.parseInt(digits, 10)));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateSaldoAwal(parseIDR(inputVal));
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  const isLow = cashBalance < 0;

  return (
    <header className="sticky top-0 z-30 border-b border-emerald-900/20 bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-700 text-white shadow-md backdrop-blur-md">
      <div className="mx-auto max-w-md px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
              <Wallet className="h-4 w-4 text-emerald-100" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200/90">
                Keuangan Keluarga
              </p>
              <p
                className={`tabular-nums truncate text-sm font-bold ${
                  isLow ? "text-amber-200" : "text-white"
                }`}
              >
                Uang cash tersisa = Rp {formatIDR(cashBalance)}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={openEditor}
              className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/25 active:scale-95"
              title="Atur saldo awal cash"
            >
              <Pencil className="h-3 w-3" />
              Saldo
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="rounded-xl bg-white/15 p-1.5 text-white ring-1 ring-white/15 transition hover:bg-white/25 active:scale-95 disabled:opacity-50"
              aria-label="Muat ulang data"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>
            {pinEnabled && (
              <button
                type="button"
                onClick={onLogout}
                className="rounded-xl bg-white/15 p-1.5 text-white ring-1 ring-white/15 transition hover:bg-rose-500/70 active:scale-95"
                aria-label="Keluar"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {editing && (
          <form
            onSubmit={handleSave}
            className="mt-3 rounded-2xl bg-emerald-950/50 p-3 ring-1 ring-white/15"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-medium text-emerald-100">
                Atur Saldo Awal Cash (Saat ini: Rp {formatIDR(saldoAwalCash)})
              </span>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg p-0.5 text-emerald-200 hover:bg-white/10"
                aria-label="Tutup"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  value={inputVal}
                  onChange={(e) => handleInputChange(e.target.value)}
                  placeholder="0"
                  className="tabular-nums w-full rounded-xl bg-white py-2 pl-8 pr-3 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-xs transition hover:bg-amber-300 active:scale-95 disabled:opacity-50"
              >
                {saving ? "..." : "Simpan"}
              </button>
            </div>
          </form>
        )}
      </div>
    </header>
  );
}
