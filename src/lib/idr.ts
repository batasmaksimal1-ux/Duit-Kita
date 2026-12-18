export function parseIDR(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  }
  if (typeof value !== "string") return 0;

  let clean = value.trim().replace(/rp|idr|\s+/gi, "");
  if (!clean) return 0;

  if (/,\d{1,2}$/.test(clean)) {
    clean = clean.replace(/,\d{1,2}$/, "");
  } else if (/\.\d{1,2}$/.test(clean) && !/^\d{1,3}(\.\d{3})+$/.test(clean)) {
    clean = clean.replace(/\.\d{1,2}$/, "");
  }

  const digits = clean.replace(/[^\d]/g, "");
  if (!digits) return 0;

  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

export function formatIDR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat("id-ID").format(safe);
}

export function formatRp(amount: number, compact = false): string {
  const prefix = compact ? "Rp" : "Rp ";
  if (amount < 0) return `-${prefix}${formatIDR(Math.abs(amount))}`;
  return `${prefix}${formatIDR(amount)}`;
}
