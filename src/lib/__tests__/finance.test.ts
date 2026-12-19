import test from "node:test";
import assert from "node:assert/strict";
import { parseIDR, formatIDR } from "../idr.ts";
import {
  calculateCashBalance,
  calculateCategoryBreakdown,
  calculateSummary,
} from "../calculations.ts";
import type { Transaksi } from "../../types/finance.ts";

test("parseIDR handles Indonesian and mixed formats accurately", () => {
  assert.equal(parseIDR("150.000,00"), 150000);
  assert.equal(parseIDR("Rp 1.250.000,50"), 1250000);
  assert.equal(parseIDR("150,000.00"), 150000);
  assert.equal(parseIDR("Rp25.000"), 25000);
  assert.equal(parseIDR("150000.00"), 150000);
  assert.equal(parseIDR("150000"), 150000);
  assert.equal(parseIDR(75000), 75000);
  assert.equal(parseIDR(""), 0);
});

test("formatIDR uses dot thousand separator", () => {
  assert.equal(formatIDR(150000), "150.000");
});

test("calculateCashBalance & calculateSummary prevent double counting Tarik Tunai ATM", () => {
  const list: Transaksi[] = [
    {
      tanggal: "2026-12-01",
      waktu: "09:00",
      sumber: "Bank",
      tipe: "Pemasukan",
      kategori: "Gaji",
      nominal: 5000000,
      biaya_admin: 0,
      keterangan: "Gaji bulanan",
      input: "Manual",
    },
    {
      tanggal: "2026-12-02",
      waktu: "10:00",
      sumber: "Bank",
      tipe: "Tarik Tunai ATM",
      kategori: "Tarik Tunai",
      nominal: 500000,
      biaya_admin: 0,
      keterangan: "ATM BCA",
      input: "AI",
    },
    {
      tanggal: "2026-12-03",
      waktu: "12:00",
      sumber: "Cash",
      tipe: "Pengeluaran",
      kategori: "Makan",
      nominal: 75000,
      biaya_admin: 0,
      keterangan: "Makan siang",
      input: "Manual",
    },
    {
      tanggal: "2026-12-04",
      waktu: "15:00",
      sumber: "Bank",
      tipe: "Pengeluaran",
      kategori: "Listrik",
      nominal: 300000,
      biaya_admin: 2500,
      keterangan: "Token PLN",
      input: "AI",
    },
  ];

  assert.equal(calculateCashBalance(200000, list), 625000);
  const summary = calculateSummary(list);
  assert.equal(summary.totalPemasukan, 5000000);
  assert.equal(summary.totalPengeluaran, 377500);
  assert.equal(summary.selisih, 4622500);
});

test("calculateCategoryBreakdown ranks expenses and excludes Pemasukan & Tarik Tunai ATM", () => {
  const list: Transaksi[] = [
    {
      tanggal: "2026-12-01",
      waktu: "09:00",
      sumber: "Bank",
      tipe: "Pemasukan",
      kategori: "Gaji",
      nominal: 5000000,
      biaya_admin: 0,
      keterangan: "Gaji",
      input: "Manual",
    },
    {
      tanggal: "2026-12-02",
      waktu: "10:00",
      sumber: "Bank",
      tipe: "Tarik Tunai ATM",
      kategori: "Tarik Tunai",
      nominal: 500000,
      biaya_admin: 0,
      keterangan: "ATM",
      input: "AI",
    },
    {
      tanggal: "2026-12-03",
      waktu: "12:00",
      sumber: "Cash",
      tipe: "Pengeluaran",
      kategori: "Jajan/Makan",
      nominal: 100000,
      biaya_admin: 0,
      keterangan: "Makan",
      input: "Manual",
    },
    {
      tanggal: "2026-12-04",
      waktu: "15:00",
      sumber: "Bank",
      tipe: "Pengeluaran",
      kategori: "Sembako/Dapur",
      nominal: 295000,
      biaya_admin: 5000,
      keterangan: "Supermarket",
      input: "AI",
    },
  ];

  const breakdown = calculateCategoryBreakdown(list);
  assert.equal(breakdown.length, 2);
  assert.deepEqual(breakdown[0], {
    kategori: "Sembako/Dapur",
    total: 300000,
    persentase: 75,
  });
  assert.deepEqual(breakdown[1], {
    kategori: "Jajan/Makan",
    total: 100000,
    persentase: 25,
  });

  assert.deepEqual(calculateCategoryBreakdown(list.slice(0, 2)), []);
});
