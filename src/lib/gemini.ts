import { parseIDR } from "@/lib/idr";
import type {
  MetodeBayar,
  ScanResult,
  Sumber,
  TipeTransaksi,
} from "@/types/finance";

const VALID_TIPE: TipeTransaksi[] = [
  "Pengeluaran",
  "Pemasukan",
  "Tarik Tunai ATM",
];

const BELANJA_KATEGORI = [
  "Sembako/Dapur",
  "Anak",
  "Rumah Tangga",
  "Jajan/Makan",
  "Transport",
  "Tagihan",
  "Lainnya",
] as const;

function todayJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

function normalizeDate(raw: unknown): string {
  if (typeof raw !== "string") return todayJakarta();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    const year = y.length === 2 ? `20${y}` : y;
    return `${year}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return todayJakarta();
}

function normalizeTipe(raw: unknown, jenisStruk?: unknown): TipeTransaksi {
  const combined = `${typeof raw === "string" ? raw : ""} ${typeof jenisStruk === "string" ? jenisStruk : ""}`.toLowerCase();
  if (combined.includes("tarik") || combined.includes("atm")) {
    return "Tarik Tunai ATM";
  }
  if (typeof raw === "string") {
    const low = raw.trim().toLowerCase();
    if (low.includes("masuk") || low.includes("terima") || low.includes("kredit")) {
      return "Pemasukan";
    }
    const exact = VALID_TIPE.find((t) => t.toLowerCase() === low);
    if (exact) return exact;
  }
  return "Pengeluaran";
}

function normalizeMetodeBayar(
  rawMetode: unknown,
  rawSumber: unknown,
  tipe: TipeTransaksi
): MetodeBayar | undefined {
  if (tipe === "Tarik Tunai ATM") return undefined;
  const text = `${typeof rawMetode === "string" ? rawMetode : ""} ${typeof rawSumber === "string" ? rawSumber : ""}`.toLowerCase();
  if (text.includes("qris") || /\bqr\b/.test(text)) return "QRIS";
  if (text.includes("cash") || text.includes("tunai")) return "Cash";
  if (text.trim()) return "Transfer";
  return undefined;
}

function inferSumber(
  raw: unknown,
  tipe: TipeTransaksi,
  metodeBayar?: MetodeBayar
): Sumber {
  if (tipe === "Tarik Tunai ATM") return "Bank";
  if (metodeBayar === "Cash") return "Cash";
  if (metodeBayar === "QRIS" || metodeBayar === "Transfer") return "Bank";
  if (
    typeof raw === "string" &&
    (raw.toLowerCase().includes("cash") || raw.toLowerCase().includes("tunai"))
  ) {
    return "Cash";
  }
  return "Bank";
}

function normalizeKategori(raw: unknown, tipe: TipeTransaksi): string {
  if (tipe === "Tarik Tunai ATM") return "Tarik Tunai";
  const text = typeof raw === "string" ? raw.trim() : "";
  if (tipe === "Pemasukan") return text || "Gaji";
  if (!text) return "Lainnya";

  const low = text.toLowerCase();
  const exact = BELANJA_KATEGORI.find((k) => k.toLowerCase() === low);
  if (exact) return exact;

  if (/(sembako|dapur|beras|sayur|lauk|pasar|supermarket|minimarket|grocer|belanja)/.test(low)) {
    return "Sembako/Dapur";
  }
  if (/(anak|bayi|popok|diaper|pampers|susu|sekolah|mainan)/.test(low)) {
    return "Anak";
  }
  if (/(rumah|tangga|sabun|deterjen|kebersihan|perabot|galon|gas)/.test(low)) {
    return "Rumah Tangga";
  }
  if (/(jajan|makan|minum|kopi|cafe|resto|warung|snack|food)/.test(low)) {
    return "Jajan/Makan";
  }
  if (/(transport|bensin|bbm|pertamina|parkir|tol|ojek|grab|gojek|kereta|bus)/.test(low)) {
    return "Transport";
  }
  if (/(tagihan|listrik|pln|air|pdam|internet|wifi|pulsa|paket data|bpjs|cicilan|sewa)/.test(low)) {
    return "Tagihan";
  }
  return "Lainnya";
}

function buildKeterangan(
  rawMerchant: unknown,
  rawKeterangan: unknown,
  metodeBayar?: MetodeBayar
): string {
  const merchant = typeof rawMerchant === "string" ? rawMerchant.trim() : "";
  const ket = typeof rawKeterangan === "string" ? rawKeterangan.trim() : "";

  let result = ket;
  if (merchant && !ket) {
    result = merchant;
  } else if (merchant && !ket.toLowerCase().includes(merchant.toLowerCase())) {
    result = `${merchant} - ${ket}`;
  }

  if (metodeBayar === "QRIS" && !result.toLowerCase().includes("qris")) {
    result = result ? `${result} (QRIS)` : "Pembayaran QRIS";
  }
  return result;
}

function buildOcrPrompt(): string {
  return `Ekstrak data dari gambar struk Indonesia. Kenali 3 tipe struk berikut:
1. Struk Belanja (minimarket, supermarket, warung, restoran, atau struk/invoice belanja online):
   - Set "jenis_struk" = "Belanja", "tipe" = "Pengeluaran".
   - Ekstrak tanggal transaksi, nama toko/merchant ("merchant"), dan total akhir/grand total yang dibayar ("nominal", bukan subtotal/uang tunai/kembalian).
   - Deteksi "metode_bayar": "Cash" (jika TUNAI/CASH tanpa QRIS/Debit/Transfer), "QRIS" (jika QRIS/QR), atau "Transfer" (jika Transfer/Debit/Kartu/VA/E-Wallet).
   - Set "sumber" = "Cash" jika metode_bayar = "Cash", selain itu "Bank".
   - Pilih 1 "kategori" terdekat dari: "Sembako/Dapur", "Anak", "Rumah Tangga", "Jajan/Makan", "Transport", "Tagihan", "Lainnya" berdasarkan isi belanja/merchant.
2. Struk Transfer Bank / E-Wallet:
   - Set "jenis_struk" = "Transfer", "sumber" = "Bank", "metode_bayar" = "Transfer".
   - Jika transfer masuk/dana masuk/gaji: set "tipe" = "Pemasukan" dan "kategori" = "Gaji" (jika gaji) atau "Lainnya".
   - Jika transfer keluar: set "tipe" = "Pengeluaran", pisahkan nominal utama dan "biaya_admin", pilih "kategori" terdekat dari: "Sembako/Dapur", "Anak", "Rumah Tangga", "Jajan/Makan", "Transport", "Tagihan", "Lainnya".
3. Struk Tarik Tunai ATM:
   - Set "jenis_struk" = "Tarik Tunai ATM", "tipe" = "Tarik Tunai ATM", "sumber" = "Bank", "kategori" = "Tarik Tunai".
   - Ekstrak nominal penarikan dan biaya_admin (0 jika tidak ada).

Kembalikan HANYA JSON valid (tanpa markdown atau teks tambahan) dengan struktur persis berikut:
{
  "jenis_struk": "Belanja" | "Transfer" | "Tarik Tunai ATM",
  "tipe": "Pengeluaran" | "Pemasukan" | "Tarik Tunai ATM",
  "sumber": "Bank" | "Cash",
  "metode_bayar": "Cash" | "Transfer" | "QRIS",
  "merchant": "nama toko/merchant/bank/pihak tujuan",
  "nominal": "string/angka grand total atau nominal utama tanpa mata uang",
  "biaya_admin": "string/angka biaya admin (0 jika tidak ada)",
  "tanggal": "YYYY-MM-DD",
  "kategori": "Sembako/Dapur" | "Anak" | "Rumah Tangga" | "Jajan/Makan" | "Transport" | "Tagihan" | "Tarik Tunai" | "Gaji" | "Lainnya",
  "keterangan": "ringkasan singkat nama toko/merchant atau tujuan transfer"
}
Tanggal default jika tidak terbaca jelas: ${todayJakarta()}.`;
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Output AI bukan JSON valid");
    return JSON.parse(match[0]) as Record<string, unknown>;
  }
}

function parseScanResult(rawText: string): ScanResult {
  const parsed = extractJsonObject(rawText);
  const tipe = normalizeTipe(parsed.tipe, parsed.jenis_struk);
  const metodeBayar = normalizeMetodeBayar(
    parsed.metode_bayar,
    parsed.sumber,
    tipe
  );

  return {
    tipe,
    sumber: inferSumber(parsed.sumber, tipe, metodeBayar),
    ...(metodeBayar ? { metode_bayar: metodeBayar } : {}),
    nominal: parseIDR(parsed.nominal),
    biaya_admin: parseIDR(parsed.biaya_admin),
    tanggal: normalizeDate(parsed.tanggal),
    kategori: normalizeKategori(parsed.kategori, tipe),
    keterangan: buildKeterangan(
      parsed.merchant,
      parsed.keterangan,
      metodeBayar
    ),
  };
}

const BUSY_STATUSES = new Set([429, 503]);
const RETRY_DELAY_MS = 1500;
const BUSY_ERROR_MESSAGE =
  "Server AI gratis sedang penuh. Silakan tunggu 15–30 detik lalu klik Scan lagi.";
const FALLBACK_ERROR_MESSAGE =
  "Gagal membaca struk saat ini. Silakan coba Scan lagi beberapa saat.";
const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "qwen/qwen3.8-27b";
const FALLBACK_OPENROUTER_MODELS = [
  "openrouter/free",
  "qwen/qwen2.5-vl-72b-instruct:free",
  "meta-llama/llama-3.2-11b-vision-instruct:free",
];

class ProviderHttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isBusyError(err: unknown): boolean {
  return err instanceof ProviderHttpError && BUSY_STATUSES.has(err.status);
}

function getOpenRouterModels(): string[] {
  const primary = (process.env.OPENROUTER_MODEL ?? "").trim();
  const list = primary
    ? [primary, ...FALLBACK_OPENROUTER_MODELS]
    : [...FALLBACK_OPENROUTER_MODELS];
  return Array.from(new Set(list));
}

async function callOpenAICompatibleVision(
  endpoint: string,
  providerName: string,
  apiKey: string,
  model: string,
  base64Data: string,
  mimeType: string,
  prompt: string
): Promise<string> {
  const imageUrl = `data:${mimeType || "image/jpeg"};base64,${base64Data}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageUrl } },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new ProviderHttpError(
      res.status,
      BUSY_STATUSES.has(res.status)
        ? BUSY_ERROR_MESSAGE
        : `${providerName} API error (${res.status})`
    );
  }

  const payload = await res.json();
  const payloadErrCode = Number(payload?.error?.code);
  if (BUSY_STATUSES.has(payloadErrCode)) {
    throw new ProviderHttpError(payloadErrCode, BUSY_ERROR_MESSAGE);
  }

  const content = payload?.choices?.[0]?.message?.content;
  const rawText = Array.isArray(content)
    ? content.map((p: { text?: string }) => p?.text ?? "").join("\n")
    : typeof content === "string"
      ? content
      : "";

  if (!rawText.trim()) {
    throw new Error(`Respon ${providerName} kosong`);
  }
  return rawText;
}

async function callGroqVision(
  apiKey: string,
  base64Data: string,
  mimeType: string,
  prompt: string
): Promise<string> {
  const model = (process.env.GROQ_MODEL ?? "").trim() || DEFAULT_GROQ_MODEL;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await callOpenAICompatibleVision(
        GROQ_ENDPOINT,
        "Groq",
        apiKey,
        model,
        base64Data,
        mimeType,
        prompt
      );
    } catch (err) {
      lastError = err;
      if (isBusyError(err) && attempt === 0) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(FALLBACK_ERROR_MESSAGE);
}

async function callOpenRouterWithFallback(
  apiKey: string,
  base64Data: string,
  mimeType: string,
  prompt: string
): Promise<string> {
  const models = getOpenRouterModels();
  let lastError: unknown = null;
  let sawBusy = false;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const maxAttempts = i === 0 ? 2 : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        return await callOpenAICompatibleVision(
          OPENROUTER_ENDPOINT,
          "OpenRouter",
          apiKey,
          model,
          base64Data,
          mimeType,
          prompt
        );
      } catch (err) {
        lastError = err;
        if (isBusyError(err)) {
          sawBusy = true;
          if (attempt + 1 < maxAttempts || i + 1 < models.length) {
            await sleep(RETRY_DELAY_MS);
          }
          continue;
        }
        if (
          err instanceof ProviderHttpError &&
          (err.status === 400 || err.status === 404 || err.status >= 500)
        ) {
          break;
        }
        throw err;
      }
    }
  }

  if (sawBusy) {
    throw new ProviderHttpError(429, BUSY_ERROR_MESSAGE);
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(FALLBACK_ERROR_MESSAGE);
}

async function callGeminiVision(
  apiKey: string,
  base64Data: string,
  mimeType: string,
  prompt: string
): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: mimeType || "image/jpeg",
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
    }
  );

  if (!res.ok) {
    throw new ProviderHttpError(
      res.status,
      BUSY_STATUSES.has(res.status)
        ? BUSY_ERROR_MESSAGE
        : `Gemini API error (${res.status})`
    );
  }

  const payload = await res.json();
  const rawText: string =
    payload?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

  if (!rawText.trim()) {
    throw new Error("Respon Gemini kosong");
  }
  return rawText;
}

export async function scanReceiptWithGemini(
  base64Data: string,
  mimeType: string
): Promise<ScanResult> {
  const groqKey = (process.env.GROQ_API_KEY ?? "").trim();
  const openrouterKey = (process.env.OPENROUTER_API_KEY ?? "").trim();
  const geminiKey = (process.env.GEMINI_API_KEY ?? "").trim();

  if (!groqKey && !openrouterKey && !geminiKey) {
    throw new Error(
      "GROQ_API_KEY, OPENROUTER_API_KEY, atau GEMINI_API_KEY belum dikonfigurasi"
    );
  }

  const prompt = buildOcrPrompt();
  let sawBusy = false;

  if (groqKey) {
    try {
      const rawText = await callGroqVision(groqKey, base64Data, mimeType, prompt);
      return parseScanResult(rawText);
    } catch (err) {
      if (isBusyError(err)) sawBusy = true;
    }
  }

  if (openrouterKey) {
    try {
      const rawText = await callOpenRouterWithFallback(
        openrouterKey,
        base64Data,
        mimeType,
        prompt
      );
      return parseScanResult(rawText);
    } catch (err) {
      if (isBusyError(err)) sawBusy = true;
    }
  }

  if (geminiKey) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const rawText = await callGeminiVision(
          geminiKey,
          base64Data,
          mimeType,
          prompt
        );
        return parseScanResult(rawText);
      } catch (err) {
        if (isBusyError(err)) {
          sawBusy = true;
          if (attempt === 0) {
            await sleep(RETRY_DELAY_MS);
            continue;
          }
        }
        break;
      }
    }
  }

  throw new Error(sawBusy ? BUSY_ERROR_MESSAGE : FALLBACK_ERROR_MESSAGE);
}
