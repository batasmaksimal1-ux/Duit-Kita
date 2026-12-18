"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Banknote,
  Camera,
  CheckCircle2,
  PenSquare,
  X,
} from "lucide-react";
import { CashStatusBar } from "@/components/CashStatusBar";
import { DashboardView } from "@/components/DashboardView";
import { ManualTransactionForm } from "@/components/ManualTransactionForm";
import { QuickCashForm } from "@/components/QuickCashForm";
import { ScanReceiptCard } from "@/components/ScanReceiptCard";
import type { DashboardData } from "@/types/finance";

interface FinanceAppProps {
  initialData: DashboardData | null;
  initialError?: string;
  currentMonth: string;
  pinEnabled: boolean;
}

export function FinanceApp({
  initialData,
  initialError = "",
  currentMonth,
  pinEnabled,
}: FinanceAppProps) {
  const router = useRouter();
  const [data, setData] = useState<DashboardData>(
    initialData ?? { saldoAwalCash: 0, cashBalance: 0, transaksi: [] }
  );
  const [activeTab, setActiveTab] = useState<"cash" | "scan" | "manual">(
    "cash"
  );
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(initialError ? { type: "err", text: initialError } : null);

  const todayDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  function showToast(type: "ok" | "err", text: string) {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }

  async function refreshData() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = (await res.json()) as DashboardData & { error?: string };
      if (!res.ok) throw new Error(json.error || "Gagal memuat data");
      setData(json);
    } catch (err) {
      showToast(
        "err",
        err instanceof Error ? err.message : "Gagal memuat data"
      );
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSaveTransaction(payload: Record<string, unknown>) {
    const res = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as DashboardData & {
      error?: string;
      wa?: { sent: boolean; skipped?: boolean; error?: string };
    };
    if (!res.ok) {
      showToast("err", json.error || "Gagal menyimpan transaksi");
      throw new Error(json.error || "Gagal menyimpan");
    }
    setData({
      saldoAwalCash: json.saldoAwalCash,
      cashBalance: json.cashBalance,
      transaksi: json.transaksi,
    });
    const waNote = json.wa?.sent
      ? " + notif WA terkirim"
      : json.wa?.error
        ? ` (WA gagal: ${json.wa.error})`
        : "";
    showToast("ok", `Transaksi tersimpan${waNote}`);
  }

  async function handleUpdateSaldoAwal(amount: number) {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ saldoAwalCash: amount }),
    });
    const json = (await res.json()) as DashboardData & { error?: string };
    if (!res.ok) {
      showToast("err", json.error || "Gagal update saldo awal");
      return;
    }
    setData(json);
    showToast("ok", "Saldo awal cash diperbarui");
  }

  async function handleSendRecap(month: string) {
    const res = await fetch("/api/wa-recap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month }),
    });
    const json = (await res.json()) as {
      error?: string;
      wa?: { sent: boolean; skipped?: boolean; error?: string };
    };
    if (!res.ok) {
      showToast("err", json.error || "Gagal mengirim rekap WA");
      return;
    }
    if (json.wa?.skipped) {
      showToast("err", "Konfigurasi WA belum diisi di .env");
    } else if (json.wa?.error) {
      showToast("err", json.wa.error);
    } else {
      showToast("ok", "Rekap bulanan terkirim ke grup WA");
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen pb-14">
      <CashStatusBar
        cashBalance={data.cashBalance}
        saldoAwalCash={data.saldoAwalCash}
        pinEnabled={pinEnabled}
        onUpdateSaldoAwal={handleUpdateSaldoAwal}
        onRefresh={refreshData}
        onLogout={handleLogout}
        refreshing={refreshing}
      />

      <main className="mx-auto max-w-md space-y-4 px-4 pt-4">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="mb-3.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("cash")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                activeTab === "cash"
                  ? "bg-white text-emerald-800 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Banknote className="h-3.5 w-3.5" />
              Cash
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("scan")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                activeTab === "scan"
                  ? "bg-white text-emerald-800 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              Scan AI
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("manual")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                activeTab === "manual"
                  ? "bg-white text-emerald-800 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <PenSquare className="h-3.5 w-3.5" />
              Manual
            </button>
          </div>

          {activeTab === "cash" && (
            <QuickCashForm onSubmit={handleSaveTransaction} />
          )}
          {activeTab === "scan" && (
            <ScanReceiptCard onSave={handleSaveTransaction} />
          )}
          {activeTab === "manual" && (
            <ManualTransactionForm
              defaultDate={todayDate}
              onSubmit={handleSaveTransaction}
            />
          )}
        </section>

        <DashboardView
          transaksi={data.transaksi}
          currentMonth={currentMonth}
          onSendRecap={handleSendRecap}
        />
      </main>

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2">
          <div
            className={`flex items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs font-semibold shadow-lg ring-1 ${
              toast.type === "ok"
                ? "bg-emerald-900 text-white ring-emerald-700"
                : "bg-rose-900 text-white ring-rose-700"
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
              )}
              <span>{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white"
              aria-label="Tutup notifikasi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
