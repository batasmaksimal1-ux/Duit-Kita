"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Award,
  Calendar,
  ReceiptText,
  Send,
  Sparkles,
} from "lucide-react";
import {
  calculateCategoryBreakdown,
  calculateSummary,
  filterTransaksi,
} from "@/lib/calculations";
import { formatIDR, formatRp } from "@/lib/idr";
import type { Transaksi } from "@/types/finance";

interface DashboardViewProps {
  transaksi: Transaksi[];
  currentMonth: string;
  onSendRecap: (month: string) => Promise<void>;
}

function formatMonthOpt(ym: string): string {
  if (ym === "all") return "Semua Bulan";
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(new Date(y, m - 1, 1));
}

function formatDateGroupLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;

  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(yesterday);

  if (dateStr === todayStr) return "Hari Ini";
  if (dateStr === yesterdayStr) return "Kemarin";

  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

export function DashboardView({
  transaksi,
  currentMonth,
  onSendRecap,
}: DashboardViewProps) {
  const [month, setMonth] = useState(currentMonth);
  const [sumber, setSumber] = useState<"Semua" | "Bank" | "Cash">("Semua");
  const [sendingRecap, setSendingRecap] = useState(false);

  const monthOptions = useMemo(() => {
    const set = new Set<string>([currentMonth]);
    for (const item of transaksi) {
      if (item.tanggal.length >= 7) set.add(item.tanggal.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transaksi, currentMonth]);

  const monthFiltered = useMemo(
    () => filterTransaksi(transaksi, month, "Semua"),
    [transaksi, month]
  );

  const summary = useMemo(
    () => calculateSummary(monthFiltered),
    [monthFiltered]
  );

  const categoryBreakdown = useMemo(
    () => calculateCategoryBreakdown(monthFiltered),
    [monthFiltered]
  );

  const topCategory = categoryBreakdown[0] ?? null;

  const listFiltered = useMemo(
    () => filterTransaksi(transaksi, month, sumber),
    [transaksi, month, sumber]
  );

  const groupedList = useMemo(() => {
    const groups: { date: string; label: string; items: Transaksi[] }[] = [];
    for (const tx of listFiltered) {
      const last = groups[groups.length - 1];
      if (last && last.date === tx.tanggal) {
        last.items.push(tx);
      } else {
        groups.push({
          date: tx.tanggal,
          label: formatDateGroupLabel(tx.tanggal),
          items: [tx],
        });
      }
    }
    return groups;
  }, [listFiltered]);

  const spendRatio =
    summary.totalPemasukan > 0
      ? Math.min(
          100,
          Math.round((summary.totalPengeluaran / summary.totalPemasukan) * 100)
        )
      : summary.totalPengeluaran > 0
        ? 100
        : 0;

  async function handleRecap() {
    setSendingRecap(true);
    try {
      await onSendRecap(month);
    } finally {
      setSendingRecap(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            Ringkasan Keuangan
          </h2>
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-7 pr-2.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {formatMonthOpt(m)}
                </option>
              ))}
              <option value="all">Semua Bulan</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-emerald-50/90 p-3 ring-1 ring-emerald-100">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
              <ArrowDownLeft className="h-3.5 w-3.5" />
              Total Pemasukan
            </div>
            <p className="tabular-nums mt-1 text-sm font-extrabold text-emerald-950">
              Rp {formatIDR(summary.totalPemasukan)}
            </p>
          </div>

          <div className="rounded-2xl bg-rose-50/90 p-3 ring-1 ring-rose-100">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700">
              <ArrowUpRight className="h-3.5 w-3.5" />
              Total Pengeluaran
            </div>
            <p className="tabular-nums mt-1 text-sm font-extrabold text-rose-950">
              Rp {formatIDR(summary.totalPengeluaran)}
            </p>
            <p className="mt-0.5 text-[10px] text-rose-600/80">
              Bank+Cash, excl. Tarik ATM
            </p>
          </div>
        </div>

        <div className="mt-2.5 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">
              Selisih Periode Ini
            </span>
            <span
              className={`tabular-nums text-sm font-extrabold ${
                summary.selisih >= 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {formatRp(summary.selisih)}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                spendRatio > 90
                  ? "bg-rose-500"
                  : spendRatio > 70
                    ? "bg-amber-500"
                    : "bg-emerald-500"
              }`}
              style={{ width: `${spendRatio}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleRecap}
          disabled={sendingRecap}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          {sendingRecap ? "Mengirim rekap..." : "Kirim Rekap Bulan Ini ke WA"}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            Pos Belanja Terbesar
          </h2>
          {categoryBreakdown.length > 0 && (
            <span className="text-[11px] font-medium text-slate-400">
              {categoryBreakdown.length} kategori
            </span>
          )}
        </div>

        {!topCategory ? (
          <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
            Belum ada pengeluaran pada periode ini.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="rounded-2xl bg-amber-50/90 p-3.5 ring-1 ring-amber-200/80">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800">
                <Award className="h-3.5 w-3.5 text-amber-600" />
                Pengeluaran Tertinggi
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="truncate text-sm font-extrabold text-slate-900">
                  {topCategory.kategori}
                </p>
                <span className="tabular-nums shrink-0 rounded-full bg-amber-200/80 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                  {topCategory.persentase}%
                </span>
              </div>
              <p className="tabular-nums mt-0.5 text-base font-extrabold text-amber-950">
                Rp {formatIDR(topCategory.total)}
              </p>
              <p className="mt-0.5 text-[11px] text-amber-800/80">
                {topCategory.persentase}% dari total pengeluaran{" "}
                {month === "all" ? "periode ini" : "bulan ini"}
              </p>
            </div>

            <ul className="space-y-2.5">
              {categoryBreakdown.map((item, idx) => (
                <li key={item.kategori} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          idx === 0
                            ? "bg-amber-100 text-amber-900"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="truncate font-semibold text-slate-800">
                        {item.kategori}
                      </span>
                    </div>
                    <div className="tabular-nums flex shrink-0 items-baseline gap-1.5">
                      <span className="font-bold text-slate-900">
                        Rp {formatIDR(item.total)}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        {item.persentase}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0 ? "bg-amber-500" : "bg-emerald-500"
                      }`}
                      style={{ width: `${Math.min(100, item.persentase)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            Riwayat Transaksi{" "}
            <span className="text-xs font-medium text-slate-400">
              ({listFiltered.length})
            </span>
          </h2>
          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            {(["Semua", "Bank", "Cash"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSumber(s)}
                className={`rounded-lg px-2.5 py-1 transition ${
                  sumber === s
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {groupedList.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <ReceiptText className="h-5 w-5" />
            </div>
            <p className="text-xs font-semibold text-slate-600">
              Belum ada transaksi
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Catat belanja cash atau scan struk di atas.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedList.map((group) => (
              <div key={group.date}>
                <div className="mb-1.5 flex items-center justify-between border-b border-slate-100 pb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    {group.label}
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    {group.items.length} catatan
                  </span>
                </div>

                <ul className="divide-y divide-slate-100">
                  {group.items.map((tx, idx) => {
                    const isIncome = tx.tipe === "Pemasukan";
                    const isAtm = tx.tipe === "Tarik Tunai ATM";
                    return (
                      <li
                        key={`${tx.rowIndex ?? idx}-${tx.tanggal}-${tx.waktu}`}
                        className="flex items-start justify-between gap-3 py-2.5"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                              isIncome
                                ? "bg-emerald-100 text-emerald-700"
                                : isAtm
                                  ? "bg-purple-100 text-purple-700"
                                  : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {isIncome ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : isAtm ? (
                              <ArrowLeftRight className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900">
                                {tx.kategori}
                              </span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  tx.sumber === "Cash"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-sky-100 text-sky-800"
                                }`}
                              >
                                {tx.sumber}
                              </span>
                              {isAtm && (
                                <span className="rounded-md bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800">
                                  Tarik Tunai
                                </span>
                              )}
                              {tx.input === "AI" && (
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                                  <Sparkles className="h-2.5 w-2.5" />
                                  AI
                                </span>
                              )}
                            </div>

                            {tx.keterangan && (
                              <p className="mt-0.5 truncate text-xs text-slate-600">
                                {tx.keterangan}
                              </p>
                            )}

                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {tx.waktu || "--:--"}
                              {tx.biaya_admin > 0 &&
                                ` • Admin Rp ${formatIDR(tx.biaya_admin)}`}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <p
                            className={`tabular-nums text-xs font-extrabold ${
                              isIncome
                                ? "text-emerald-700"
                                : isAtm
                                  ? "text-purple-700"
                                  : "text-rose-700"
                            }`}
                          >
                            {isIncome ? "+" : isAtm ? "⇄ " : "-"}Rp{" "}
                            {formatIDR(tx.nominal)}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
