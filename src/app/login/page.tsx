"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Delete, Lock, Wallet } from "lucide-react";

const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export default function LoginPage() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitPin(targetPin: string) {
    if (!targetPin || loading) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: targetPin }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "PIN salah");
        setPin("");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitPin(pin);
  }

  function appendDigit(d: string) {
    if (loading || pin.length >= 12) return;
    setError("");
    setPin((prev) => prev + d);
  }

  function backspace() {
    if (loading) return;
    setPin((prev) => prev.slice(0, -1));
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-8">
      <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm">
          <Wallet className="h-6 w-6" />
        </div>
        <h1 className="text-center text-lg font-extrabold text-slate-900">
          Keuangan Keluarga
        </h1>
        <p className="mt-1 flex items-center justify-center gap-1 text-xs font-medium text-slate-500">
          <Lock className="h-3.5 w-3.5" />
          Masukkan PIN untuk membuka aplikasi
        </p>

        <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            value={pin}
            onChange={(e) => {
              setError("");
              setPin(e.target.value);
            }}
            placeholder="••••••"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-2xl font-bold tracking-[0.35em] text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-emerald-100"
            required
          />

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <div className="grid grid-cols-3 gap-2">
            {KEYPAD.map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => appendDigit(digit)}
                className="rounded-2xl bg-slate-100 py-3 text-base font-bold text-slate-800 transition hover:bg-slate-200 active:scale-95"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPin("")}
              className="rounded-2xl bg-slate-100 py-3 text-xs font-bold text-slate-500 transition hover:bg-slate-200 active:scale-95"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => appendDigit("0")}
              className="rounded-2xl bg-slate-100 py-3 text-base font-bold text-slate-800 transition hover:bg-slate-200 active:scale-95"
            >
              0
            </button>
            <button
              type="button"
              onClick={backspace}
              aria-label="Hapus digit"
              className="flex items-center justify-center rounded-2xl bg-slate-100 py-3 text-slate-600 transition hover:bg-slate-200 active:scale-95"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={loading || !pin}
            className="w-full rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm shadow-emerald-600/25 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? "Memeriksa..." : "Masuk"}
          </button>
        </form>
      </div>
    </main>
  );
}
