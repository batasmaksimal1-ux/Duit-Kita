import { parseIDR } from "@/lib/idr";
import type { ScanResult, Sumber, TipeTransaksi } from "@/types/finance";

const VALID_TIPE: TipeTransaksi[] = [
  "Pengeluaran",
  "Pemasukan",
  "Tarik Tunai ATM",
];

function todayJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

function normalizeDate(raw: unknown): string {
  if (typeof raw !== "string") return todayJakarta();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return todayJakarta();
}

function normalizeTipe(raw: unknown): TipeTransaksi {
  if (typeof raw === "string") {
    const low = raw.toLowerCase();
    if (low.includes("tarik") || low.includes("atm")) return "Tarik Tunai ATM";
    if (low.includes("masuk") || low.includes("terima") || low.includes("kredit")) {
      return "Pemasukan";
    }
    const exact = VALID_TIPE.find((t) => t.toLowerCase() === low);
    if (exact) return exact;
  }
  return "Pengeluaran";
}

function inferSumber(raw: unknown, tipe: TipeTransaksi): Sumber {
  if (tipe === "Tarik Tunai ATM") return "Bank";
  if (typeof raw === "string" && raw.toLowerCase().includes("cash")) {
    return "Cash";
  }
  return "Bank";
}

function buildOcrPrompt(): string {
  return `Ekstrak data dari gambar bukti transfer bank, struk belanja, atau struk tarik tunai ATM Indonesia.
Kembalikan HANYA JSON valid (tanpa markdown atau teks tambahan) dengan struktur persis berikut:
{
  "tipe": "Pengeluaran" | "Pemasukan" | "Tarik Tunai ATM",
  "sumber": "Bank" | "Cash",
  "nominal": "string/angka nominal utama tanpa mata uang atau sesuai struk",
  "biaya_admin": "string/angka biaya admin (0 jika tidak ada)",
  "tanggal": "YYYY-MM-DD",
  "kategori": "satu kategori singkat, misal: Makan, Belanja, Tagihan, Transport, Gaji, Transfer, Tarik Tunai, Kesehatan, Lainnya",
  "keterangan": "ringkasan singkat merchant/tujuan transfer/berita"
}
Aturan penting:
- Jika bukti adalah tarik tunai di ATM, set tipe = "Tarik Tunai ATM", sumber = "Bank", kategori = "Tarik Tunai".
- Jika bukti transfer masuk/dana masuk, set tipe = "Pemasukan".
- Jika struk kasir tunai (ada tulisan TUNAI/CASH tanpa QRIS/Debit/Transfer), set sumber = "Cash", selain itu "Bank".
- Tanggal default jika tidak terbaca jelas: ${todayJakarta()}.`;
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
  const tipe = normalizeTipe(parsed.tipe);

  return {
    tipe,
    sumber: inferSumber(parsed.sumber, tipe),
    nominal: parseIDR(parsed.nominal),
    biaya_admin: parseIDR(parsed.biaya_admin),
    tanggal: normalizeDate(parsed.tanggal),
    kategori:
      typeof parsed.kategori === "string" && parsed.kategori.trim()
        ? parsed.kategori.trim()
        : tipe === "Tarik Tunai ATM"
          ? "Tarik Tunai"
          : "Lainnya",
    keterangan:
      typeof parsed.keterangan === "string" ? parsed.keterangan.trim() : "",
  };
}

async function callOpenRouterVision(
  apiKey: string,
  base64Data: string,
  mimeType: string,
  prompt: string
): Promise<string> {
  const model = (process.env.OPENROUTER_MODEL ?? "").trim() || "openrouter/free";
  const imageUrl = `data:${mimeType || "image/jpeg"};base64,${base64Data}`;

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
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
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenRouter API error (${res.status}): ${errText}`);
  }

  const payload = await res.json();
  const content = payload?.choices?.[0]?.message?.content;
  const rawText = Array.isArray(content)
    ? content.map((p: { text?: string }) => p?.text ?? "").join("\n")
    : typeof content === "string"
      ? content
      : "";

  if (!rawText.trim()) {
    throw new Error("Respon OpenRouter kosong");
  }
  return rawText;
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
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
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
  const openrouterKey = (process.env.OPENROUTER_API_KEY ?? "").trim();
  const geminiKey = (process.env.GEMINI_API_KEY ?? "").trim();

  if (!openrouterKey && !geminiKey) {
    throw new Error("OPENROUTER_API_KEY atau GEMINI_API_KEY belum dikonfigurasi");
  }

  const prompt = buildOcrPrompt();
  const rawText = openrouterKey
    ? await callOpenRouterVision(openrouterKey, base64Data, mimeType, prompt)
    : await callGeminiVision(geminiKey, base64Data, mimeType, prompt);

  return parseScanResult(rawText);
}
