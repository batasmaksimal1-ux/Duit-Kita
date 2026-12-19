"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { formatIDR, parseIDR } from "@/lib/idr";
import type { ScanResult, Sumber, TipeTransaksi } from "@/types/finance";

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

const BUSY_ERROR_MESSAGE =
  "Server AI gratis sedang penuh. Silakan tunggu 15–30 detik lalu klik Scan lagi.";

async function compressReceiptImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Gagal memuat gambar"));
      image.src = objectUrl;
    });

    const maxWidth = 1280;
    const scale =
      img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8)
    );
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "struk";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function formatScanError(message: string, status?: number): string {
  const trimmed = message.trim();
  if (
    status === 429 ||
    status === 503 ||
    /\b(429|503)\b/.test(trimmed) ||
    trimmed === BUSY_ERROR_MESSAGE
  ) {
    return BUSY_ERROR_MESSAGE;
  }
  if (!trimmed || trimmed.startsWith("{") || trimmed.includes('{"error"')) {
    return "Gagal memindai gambar. Silakan coba lagi.";
  }
  return trimmed;
}

interface ScanReceiptCardProps {
  onSave: (payload: {
    tanggal: string;
    sumber: Sumber;
    tipe: TipeTransaksi;
    kategori: string;
    nominal: number;
    biaya_admin: number;
    keterangan: string;
    input: "AI";
  }) => Promise<void>;
}

export function ScanReceiptCard({ onSave }: ScanReceiptCardProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [draft, setDraft] = useState<ScanResult | null>(null);
  const [nominalText, setNominalText] = useState("");
  const [adminText, setAdminText] = useState("0");

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function clearDraft() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setDraft(null);
    setNominalText("");
    setAdminText("0");
    setError("");
  }

  function formatField(raw: string, setter: (v: string) => void) {
    const digits = raw.replace(/[^\d]/g, "");
    setter(digits ? formatIDR(Number.parseInt(digits, 10)) : "");
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl(nextUrl);
    setError("");
    setScanning(true);

    try {
      const uploadFile = await compressReceiptImage(file);
      const formData = new FormData();
      formData.append("file", uploadFile);
      const res = await fetch("/api/scan", { method: "POST", body: formData });
      const data = (await res.json().catch(() => ({}))) as Partial<ScanResult> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(formatScanError(data.error ?? "", res.status));
      }
      const result = data as ScanResult;
      setDraft(result);
      setNominalText(result.nominal > 0 ? formatIDR(result.nominal) : "");
      setAdminText(result.biaya_admin > 0 ? formatIDR(result.biaya_admin) : "0");
    } catch (err) {
      setDraft(null);
      setError(
        formatScanError(err instanceof Error ? err.message : "")
      );
    } finally {
      setScanning(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleSave() {
    if (!draft) return;
    const nominal = parseIDR(nominalText);
    if (nominal <= 0) {
      setError("Nominal harus lebih dari 0");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave({
        tanggal: draft.tanggal,
        sumber: draft.tipe === "Tarik Tunai ATM" ? "Bank" : draft.sumber,
        tipe: draft.tipe,
        kategori: draft.kategori || "Lainnya",
        nominal,
        biaya_admin: parseIDR(adminText),
        keterangan: draft.keterangan,
        input: "AI",
      });
      clearDraft();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan transaksi");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={scanning}
        className="group flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-emerald-300 bg-gradient-to-b from-emerald-50/90 to-teal-50/60 px-4 py-5 text-center transition hover:border-emerald-400 hover:from-emerald-100/70 active:scale-[0.99] disabled:opacity-60"
      >
        {scanning ? (
          <>
            <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
            <span className="text-xs font-bold text-emerald-900">
              Membaca struk dengan AI Vision...
            </span>
          </>
        ) : (
          <>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-xs ring-1 ring-emerald-200 transition group-hover:scale-105">
              {draft ? (
                <ImagePlus className="h-5 w-5" />
              ) : (
                <Camera className="h-5 w-5" />
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-900">
              {draft
                ? "Ganti Foto Struk / Bukti Transfer"
                : "Upload Foto Struk / Bukti Transfer"}
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            </span>
            <span className="text-[11px] text-emerald-700/80">
              Deteksi otomatis struk belanja, transfer & Tarik Tunai ATM
            </span>
          </>
        )}
      </button>

      {error && (
        <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
          {error}
        </p>
      )}

      {draft && (
        <div className="space-y-3 rounded-2xl border border-amber-200/90 bg-amber-50/60 p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-900">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Hasil Scan AI (Koreksi Cepat)
            </span>
            <button
              type="button"
              onClick={clearDraft}
              className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700"
              aria-label="Tutup preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {previewUrl && (
            <div className="flex items-center gap-3 rounded-xl bg-white/80 p-2 ring-1 ring-amber-200/70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Preview struk"
                className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
              />
              <div className="min-w-0 text-[11px] text-slate-600">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-semibold text-slate-800">
                    Foto berhasil dibaca
                  </p>
                  {draft.metode_bayar && draft.tipe !== "Tarik Tunai ATM" && (
                    <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                      Metode: {draft.metode_bayar}
                    </span>
                  )}
                </div>
                <p className="truncate">
                  {draft.tipe === "Tarik Tunai ATM"
                    ? "Menambah saldo cash & dikecualikan dari pengeluaran."
                    : "Periksa nominal lalu klik Simpan."}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Tipe
              </label>
              <select
                value={draft.tipe}
                onChange={(e) => {
                  const tipe = e.target.value as TipeTransaksi;
                  const nextSumber: Sumber =
                    tipe === "Tarik Tunai ATM" || tipe === "Pemasukan"
                      ? "Bank"
                      : draft.sumber;
                  const nextKategori =
                    tipe === "Tarik Tunai ATM"
                      ? "Tarik Tunai"
                      : tipe === "Pemasukan"
                        ? !draft.kategori ||
                          draft.kategori === "Lainnya" ||
                          draft.kategori === "Tarik Tunai"
                          ? "Gaji"
                          : draft.kategori
                        : draft.kategori === "Tarik Tunai" ||
                            draft.kategori === "Gaji"
                          ? "Lainnya"
                          : draft.kategori;
                  const nextKeterangan =
                    tipe === "Pemasukan"
                      ? draft.keterangan.trim() || "Gaji ke Rekening Istri"
                      : draft.keterangan === "Gaji ke Rekening Istri"
                        ? ""
                        : draft.keterangan;
                  setDraft({
                    ...draft,
                    tipe,
                    sumber: nextSumber,
                    kategori: nextKategori,
                    keterangan: nextKeterangan,
                  });
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
              >
                <option value="Pengeluaran">Pengeluaran</option>
                <option value="Pemasukan">Pemasukan (Gaji ke Rekening Istri)</option>
                <option value="Tarik Tunai ATM">Tarik Tunai ATM</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Sumber
              </label>
              <select
                value={draft.tipe === "Tarik Tunai ATM" ? "Bank" : draft.sumber}
                disabled={draft.tipe === "Tarik Tunai ATM"}
                onChange={(e) =>
                  setDraft({ ...draft, sumber: e.target.value as Sumber })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none disabled:bg-slate-100"
              >
                <option value="Bank">Bank</option>
                <option value="Cash">Cash</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Nominal
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={nominalText}
                  onChange={(e) => formatField(e.target.value, setNominalText)}
                  className="tabular-nums w-full rounded-xl border border-slate-200 bg-white py-2 pl-7 pr-2.5 text-xs font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Biaya Admin
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={adminText}
                  onChange={(e) => formatField(e.target.value, setAdminText)}
                  className="tabular-nums w-full rounded-xl border border-slate-200 bg-white py-2 pl-7 pr-2.5 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Tanggal
              </label>
              <input
                type="date"
                value={draft.tanggal}
                onChange={(e) => setDraft({ ...draft, tanggal: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Kategori
              </label>
              <input
                type="text"
                list="scan-kategori-options"
                value={draft.kategori}
                onChange={(e) =>
                  setDraft({ ...draft, kategori: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
              />
              <datalist id="scan-kategori-options">
                {KATEGORI_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Keterangan
            </label>
            <input
              type="text"
              value={draft.keterangan}
              onChange={(e) =>
                setDraft({ ...draft, keterangan: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-sm shadow-emerald-600/25 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      )}
    </div>
  );
}
