// Periode bulan "YYYY-MM" dalam zona waktu WIB (UTC+7).

const WIB_MS = 7 * 3600 * 1000;
export const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Tanggal hari ini di WIB sebagai Date UTC tengah malam (cocok untuk kolom @db.Date). */
export function todayWib(now = new Date()): Date {
  const d = new Date(now.getTime() + WIB_MS);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Periode dari tanggal (@db.Date / tengah malam UTC) atau waktu (dikonversi ke WIB). */
export function periodOf(date: Date, isDateOnly = false): string {
  const d = isDateOnly ? date : new Date(date.getTime() + WIB_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export const currentPeriod = (now = new Date()) => periodOf(now);

export function addMonths(period: string, n: number): string {
  const [y, m] = period.split("-").map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

/** Selisih bulan b − a. */
export function monthsBetween(a: string, b: string): number {
  const [ya, ma] = a.split("-").map(Number);
  const [yb, mb] = b.split("-").map(Number);
  return yb * 12 + mb - (ya * 12 + ma);
}

/** Daftar periode dari `from` sampai `to` (inklusif). */
export function periodRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let p = from; p <= to; p = addMonths(p, 1)) out.push(p);
  return out;
}

/** Hari pertama & hari setelah akhir periode (untuk filter tanggal). */
export function periodBounds(period: string): { gte: Date; lt: Date } {
  const [y, m] = period.split("-").map(Number);
  return { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) };
}

/** Tanggal jatuh tempo periode (hari dibatasi ke akhir bulan). */
export function dueDate(period: string, dueDay: number): Date {
  const [y, m] = period.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1, Math.min(dueDay, last)));
}

/** "2026-10" → "Okt 2026". */
export const periodLabel = (period: string) => {
  const [y, m] = period.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

/** Ringkas daftar periode: "Agu–Okt 2026" atau "Des 2025, Feb 2026". */
export function periodsLabel(periods: string[]): string {
  const sorted = [...periods].sort();
  if (!sorted.length) return "";
  const contiguous = sorted.every((p, i) => i === 0 || addMonths(sorted[i - 1], 1) === p);
  if (sorted.length > 2 && contiguous) {
    const [a, b] = [periodLabel(sorted[0]), periodLabel(sorted[sorted.length - 1])];
    return a.slice(-4) === b.slice(-4) ? `${a.slice(0, -5)}–${b}` : `${a} – ${b}`;
  }
  return sorted.map(periodLabel).join(", ");
}
