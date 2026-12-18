import { google, sheets_v4 } from "googleapis";
import { parseIDR } from "@/lib/idr";
import { calculateCashBalance } from "@/lib/calculations";
import type {
  DashboardData,
  InputSource,
  Sumber,
  TipeTransaksi,
  Transaksi,
} from "@/types/finance";

const TRANSAKSI_TAB = "Transaksi";
const PENGATURAN_TAB = "Pengaturan";
const SALDO_AWAL_KEY = "saldo_awal_cash";

const TRANSAKSI_HEADERS = [
  "Tanggal",
  "Waktu",
  "Sumber",
  "Tipe",
  "Kategori",
  "Nominal",
  "Biaya_Admin",
  "Keterangan",
  "Input",
];
const PENGATURAN_HEADERS = ["Key", "Value"];

function getSheetsConfig() {
  const spreadsheetId = (process.env.GOOGLE_SHEETS_ID ?? "").trim();
  const clientEmail = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? "").trim();
  const privateKey = (process.env.GOOGLE_PRIVATE_KEY ?? "")
    .replace(/\\n/g, "\n")
    .trim();

  if (!spreadsheetId || !clientEmail || !privateKey) {
    throw new Error(
      "Konfigurasi Google Sheets belum lengkap (GOOGLE_SHEETS_ID / GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY)"
    );
  }

  return { spreadsheetId, clientEmail, privateKey };
}

function createSheetsClient(): {
  sheets: sheets_v4.Sheets;
  spreadsheetId: string;
} {
  const { spreadsheetId, clientEmail, privateKey } = getSheetsConfig();
  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return {
    sheets: google.sheets({ version: "v4", auth }),
    spreadsheetId,
  };
}

let readyForSheetId: string | null = null;

async function ensureTabsAndHeaders(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string
) {
  if (readyForSheetId === spreadsheetId) return;

  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const existingTitles = new Set(
    (meta.data.sheets ?? []).map((s) => s.properties?.title).filter(Boolean)
  );

  const requests: sheets_v4.Schema$Request[] = [];
  if (!existingTitles.has(TRANSAKSI_TAB)) {
    requests.push({ addSheet: { properties: { title: TRANSAKSI_TAB } } });
  }
  if (!existingTitles.has(PENGATURAN_TAB)) {
    requests.push({ addSheet: { properties: { title: PENGATURAN_TAB } } });
  }
  if (requests.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests },
    });
  }

  const [txHeaderRes, cfgHeaderRes] = await Promise.all([
    sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${TRANSAKSI_TAB}!A1:I1`,
    }),
    sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${PENGATURAN_TAB}!A1:B1`,
    }),
  ]);

  if (!txHeaderRes.data.values?.length) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${TRANSAKSI_TAB}!A1:I1`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [TRANSAKSI_HEADERS] },
    });
  }

  if (!cfgHeaderRes.data.values?.length) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${PENGATURAN_TAB}!A1:B2`,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [PENGATURAN_HEADERS, [SALDO_AWAL_KEY, "0"]],
      },
    });
  }

  readyForSheetId = spreadsheetId;
}

function normalizeSumber(val: unknown): Sumber {
  return String(val ?? "").trim() === "Cash" ? "Cash" : "Bank";
}

function normalizeTipe(val: unknown): TipeTransaksi {
  const s = String(val ?? "").trim();
  if (s === "Pemasukan" || s === "Tarik Tunai ATM") return s;
  return "Pengeluaran";
}

function normalizeInput(val: unknown): InputSource {
  return String(val ?? "").trim() === "AI" ? "AI" : "Manual";
}

export async function getDashboardData(): Promise<DashboardData> {
  const { sheets, spreadsheetId } = createSheetsClient();
  await ensureTabsAndHeaders(sheets, spreadsheetId);

  const [txRes, cfgRes] = await Promise.all([
    sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${TRANSAKSI_TAB}!A2:I`,
    }),
    sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${PENGATURAN_TAB}!A2:B`,
    }),
  ]);

  const transaksi: Transaksi[] = (txRes.data.values ?? [])
    .map((row, idx) => ({
      rowIndex: idx + 2,
      tanggal: String(row[0] ?? "").trim(),
      waktu: String(row[1] ?? "").trim(),
      sumber: normalizeSumber(row[2]),
      tipe: normalizeTipe(row[3]),
      kategori: String(row[4] ?? "Lainnya").trim() || "Lainnya",
      nominal: parseIDR(row[5]),
      biaya_admin: parseIDR(row[6]),
      keterangan: String(row[7] ?? "").trim(),
      input: normalizeInput(row[8]),
    }))
    .filter((t) => Boolean(t.tanggal) && t.nominal >= 0);

  // Sort newest first
  transaksi.sort((a, b) => {
    const dtA = `${a.tanggal} ${a.waktu}`;
    const dtB = `${b.tanggal} ${b.waktu}`;
    return dtB.localeCompare(dtA);
  });

  const cfgRows = cfgRes.data.values ?? [];
  const saldoRow = cfgRows.find(
    (r) => String(r[0] ?? "").trim() === SALDO_AWAL_KEY
  );
  const saldoAwalCash = saldoRow ? parseIDR(saldoRow[1]) : 0;
  const cashBalance = calculateCashBalance(saldoAwalCash, transaksi);

  return { saldoAwalCash, cashBalance, transaksi };
}

export async function appendTransaksi(tx: Transaksi): Promise<DashboardData> {
  const { sheets, spreadsheetId } = createSheetsClient();
  await ensureTabsAndHeaders(sheets, spreadsheetId);

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${TRANSAKSI_TAB}!A:I`,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [
        [
          tx.tanggal,
          tx.waktu,
          tx.sumber,
          tx.tipe,
          tx.kategori,
          tx.nominal,
          tx.biaya_admin,
          tx.keterangan,
          tx.input,
        ],
      ],
    },
  });

  return getDashboardData();
}

export async function setSaldoAwalCash(amount: number): Promise<DashboardData> {
  const { sheets, spreadsheetId } = createSheetsClient();
  await ensureTabsAndHeaders(sheets, spreadsheetId);

  const cfgRes = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${PENGATURAN_TAB}!A2:B`,
  });

  const rows = cfgRes.data.values ?? [];
  const idx = rows.findIndex(
    (r) => String(r[0] ?? "").trim() === SALDO_AWAL_KEY
  );
  const cleanAmount = Math.max(0, Math.round(amount));

  if (idx >= 0) {
    const rowNum = idx + 2;
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${PENGATURAN_TAB}!A${rowNum}:B${rowNum}`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [[SALDO_AWAL_KEY, String(cleanAmount)]] },
    });
  } else {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `${PENGATURAN_TAB}!A:B`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [[SALDO_AWAL_KEY, String(cleanAmount)]] },
    });
  }

  return getDashboardData();
}
