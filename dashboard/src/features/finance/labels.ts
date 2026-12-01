import type { DepositStatus, DueSchedule, ItemStatus } from "@/lib/types";
import type { Tone } from "@/components/ui/Badge";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_LONG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "2026-10" → "Okt 2026" (atau "Oktober 2026"). */
export const periodLabel = (period: string, long = false) => {
  const [y, m] = period.split("-").map(Number);
  return `${(long ? MONTHS_LONG : MONTHS)[m - 1]} ${y}`;
};
export const monthShort = (period: string) => MONTHS[Number(period.slice(5, 7)) - 1];
export const monthName = (m: number) => MONTHS_LONG[m - 1];

export function addMonths(period: string, n: number) {
  const [y, m] = period.split("-").map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

/** Tanggal hari ini di WIB sebagai YYYY-MM-DD (sama dengan perhitungan periode di server). */
export const todayYmd = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

export const ITEM_STATUS: Record<ItemStatus, { label: string; className: string }> = {
  PAID: { label: "Lunas", className: "bg-ink" },
  PENDING: { label: "Menunggu verifikasi", className: "border border-ink bg-[repeating-linear-gradient(45deg,var(--color-ink)_0_2px,transparent_2px_5px)]" },
  OVERDUE: { label: "Menunggak", className: "border border-accent bg-accent-100" },
  UNPAID: { label: "Belum jatuh tempo", className: "border border-line bg-surface" },
  FUTURE: { label: "Periode depan", className: "border border-dashed border-line" },
  NOT_BILLED: { label: "Tidak ditagih", className: "opacity-30 border border-dashed border-line" },
};

export const SCHEDULE_LABEL: Record<DueSchedule, string> = { MONTHLY: "Bulanan", YEARLY: "Tahunan", ONCE: "Sekali bayar" };

export const DEPOSIT_STATUS: Record<DepositStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "Menunggu verifikasi", tone: "hot" },
  RECORDED: { label: "Lunas", tone: "done" },
  REJECTED: { label: "Ditolak", tone: "out" },
  CANCELLED: { label: "Dibatalkan RT", tone: "out" },
  VOID: { label: "Dibatalkan", tone: "out" },
};

export const METHOD_LABEL = { CASH: "Tunai", TRANSFER: "Transfer" } as const;
