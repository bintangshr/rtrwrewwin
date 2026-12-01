import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { joinedAt, recognizedHousehold } from "@/modules/households/household.scope";
import type { Db } from "./finance.common";
import { addMonths, dueDate, periodLabel, periodOf, periodRange, todayWib } from "./period";

// Perhitungan tagihan setoran RT: status setiap iuran × RT × periode, tunggakan, dan tagihan yang bisa dicatat.
// Kunci periode: MONTHLY "YYYY-MM", YEARLY "YYYY", ONCE "ONCE".
// Dasar hitung: PER_RT = nominal tetap per RT; PER_HOUSEHOLD = jumlah item per KK × jumlah KK aktif RT pada bulan acuan
// (KK yang sudah terdaftar s.d. bulan itu dan belum pindah sebelum bulan itu). Nominal item per KK bisa berbeda per RT
// (rtAmounts; RT yang tidak dicantumkan memakai nominal bawaan). Tagihan yang lunas memakai nominal saat lunas.

export const ONCE_KEY = "ONCE";
/** Setoran di muka paling jauh 11 bulan setelah bulan berjalan (tahunan: sampai tahun depan). */
export const MAX_ADVANCE_MONTHS = 11;

export type RateAmount = { rtId: string; amount: number };
/** Item per KK: amount = nominal bawaan semua RT; rtAmounts = nominal khusus RT tertentu (Rp 0 = item tidak ditagih di RT itu). */
export type RateComponent = { label: string; amount: number; rtAmounts?: RateAmount[] };

export const dueInclude = { rates: { orderBy: { effectiveFrom: "asc" } } } satisfies Prisma.RtDueInclude;
export type DueRow = Prisma.RtDueGetPayload<{ include: typeof dueInclude }>;

export type ItemStatus = "PAID" | "PENDING" | "OVERDUE" | "UNPAID" | "FUTURE" | "NOT_BILLED";

export type BillItem = {
  dueId: string;
  period: string;
  status: ItemStatus;
  amount: number;
  /** Iuran per KK: jumlah KK yang ditagihkan & nominal per KK. */
  households: number | null;
  perHousehold: number | null;
  dueDate: Date | null;
  paidAt: Date | null;
  depositId: string | null;
};

type Paid = { amount: number; households: number | null; paidAt: Date; depositId: string };
/** Masa tinggal KK yang diakui warga: bulan mulai & bulan pindah (null = masih tinggal). */
type Stay = { from: string; moved: string | null };

export type DueContext = {
  bills: Map<string, Paid>;
  /** Tagihan yang sedang diajukan RT (menunggu verifikasi RW). */
  pending: Set<string>;
  /** KK per RT untuk iuran per KK. */
  stays: Map<string, Stay[]>;
  today: Date;
  current: string;
  currentYear: string;
};

/**
 * Masa tagih satu KK. Pindah: masih ditagih di bulan pindah. Hapus (salah input): berhenti ditagih mulai
 * bulan dihapus, jadi KK yang dibuat & dihapus di bulan yang sama tidak pernah ditagih.
 */
export function stayOf(h: { createdAt: Date; approvedAt: Date | null; movedAt: Date | null; deletedAt: Date | null }): Stay {
  const moved = h.movedAt ? periodOf(h.movedAt, true) : h.deletedAt ? addMonths(periodOf(h.deletedAt), -1) : null;
  return { from: periodOf(joinedAt(h)), moved };
}

const k = (dueId: string, rtId: string, period: string) => `${dueId}|${rtId}|${period}`;

/** Muat tagihan yang sudah lunas & yang menunggu verifikasi untuk sejumlah iuran (opsional: RT tertentu). */
export async function loadDueContext(dueIds: string[], rtIds?: string[], db: Db = prisma): Promise<DueContext> {
  const [bills, pending, households] = await Promise.all([
    db.rtDueBill.findMany({
      where: { dueId: { in: dueIds }, ...(rtIds && { rtId: { in: rtIds } }) },
      select: { dueId: true, rtId: true, period: true, amount: true, households: true, paidAt: true, depositId: true },
    }),
    db.rtDepositItem.findMany({
      where: { dueId: { in: dueIds }, deposit: { status: "PENDING", ...(rtIds && { rtId: { in: rtIds } }) } },
      select: { dueId: true, period: true, deposit: { select: { rtId: true } } },
    }),
    // KK yang diakui (bukan salah input) untuk menghitung jumlah KK per bulan.
    db.household.findMany({
      // Soft-delete ikut dihitung untuk bulan historis (hapus KK tidak boleh menurunkan tunggakan lama).
      where: { AND: [recognizedHousehold], ...(rtIds && { rtId: { in: rtIds } }) },
      select: { rtId: true, createdAt: true, approvedAt: true, movedAt: true, deletedAt: true },
    }),
  ]);
  const stays = new Map<string, Stay[]>();
  for (const h of households) {
    const list = stays.get(h.rtId) ?? [];
    list.push(stayOf(h));
    stays.set(h.rtId, list);
  }
  const today = todayWib();
  const current = periodOf(today, true);
  return {
    bills: new Map(bills.map((b) => [k(b.dueId, b.rtId, b.period), { amount: b.amount, households: b.households, paidAt: b.paidAt, depositId: b.depositId }])),
    pending: new Set(pending.map((p) => k(p.dueId, p.deposit.rtId, p.period))),
    stays,
    today,
    current,
    currentYear: current.slice(0, 4),
  };
}

// ───────────── Periode, nominal & jatuh tempo ─────────────

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Bulan acuan nominal untuk sebuah kunci periode. */
export function rateMonth(due: Pick<DueRow, "schedule" | "dueMonth" | "startPeriod">, key: string) {
  if (due.schedule === "MONTHLY") return key;
  if (due.schedule === "YEARLY") return `${key}-${pad2(due.dueMonth ?? 1)}`;
  return due.startPeriod;
}

export function rateAt(due: Pick<DueRow, "rates">, month: string) {
  let found: DueRow["rates"][number] | undefined;
  for (const r of due.rates) if (r.effectiveFrom <= month) found = r;
  return found;
}

/** Jumlah KK aktif RT pada bulan acuan: terdaftar s.d. bulan itu dan belum pindah sebelum bulan itu. */
export function householdCount(ctx: Pick<DueContext, "stays">, rtId: string, month: string) {
  return (ctx.stays.get(rtId) ?? []).filter((x) => x.from <= month && (x.moved === null || x.moved >= month)).length;
}

/** Rincian item per KK yang berlaku untuk satu RT (tanpa rtId: nominal bawaan). */
export const componentsFor = (rate: DueRow["rates"][number] | undefined, rtId?: string) =>
  ((rate?.amounts ?? []) as RateComponent[]).map((c) => ({
    label: c.label,
    amount: (rtId ? c.rtAmounts?.find((a) => a.rtId === rtId)?.amount : undefined) ?? c.amount,
  }));

/** Nominal per KK (jumlah semua item) untuk satu RT; tanpa rtId: nominal bawaan. */
export const perHouseholdOf = (rate: DueRow["rates"][number] | undefined, rtId?: string) => componentsFor(rate, rtId).reduce((sum, c) => sum + c.amount, 0);

/** Nominal tagihan satu RT pada bulan acuan; 0 = tidak ditagih. */
export function amountFor(
  due: Pick<DueRow, "basis">,
  rate: DueRow["rates"][number] | undefined,
  rtId: string,
  month: string,
  ctx: Pick<DueContext, "stays">,
): { amount: number; households: number | null; perHousehold: number | null } {
  if (!rate) return { amount: 0, households: null, perHousehold: null };
  if (due.basis === "PER_HOUSEHOLD") {
    const perHousehold = perHouseholdOf(rate, rtId);
    const households = householdCount(ctx, rtId, month);
    return { amount: perHousehold * households, households, perHousehold };
  }
  return { amount: (rate.amounts as RateAmount[]).find((a) => a.rtId === rtId)?.amount ?? 0, households: null, perHousehold: null };
}

export function dueOf(due: Pick<DueRow, "schedule" | "dueMonth" | "dueDay" | "startPeriod" | "dueDate">, key: string): Date | null {
  if (due.schedule === "ONCE") return due.dueDate;
  return dueDate(rateMonth(due, key), due.dueDay ?? 10);
}

export function periodKeyLabel(due: Pick<DueRow, "schedule">, key: string) {
  if (due.schedule === "MONTHLY") return periodLabel(key);
  if (due.schedule === "YEARLY") return `Tahun ${key}`;
  return "Sekali bayar";
}

export function firstKey(due: Pick<DueRow, "schedule" | "startPeriod" | "dueMonth">): string {
  if (due.schedule === "MONTHLY") return due.startPeriod;
  if (due.schedule === "YEARLY") {
    const year = Number(due.startPeriod.slice(0, 4));
    const startMonth = Number(due.startPeriod.slice(5, 7));
    const dueMonth = due.dueMonth ?? 1;
    // Tahun pertama = tahun di mana bulan jatuh tempo ≥ startPeriod, supaya tidak langsung OVERDUE.
    return String(startMonth > dueMonth ? year + 1 : year);
  }
  return ONCE_KEY;
}

export function lastKey(due: Pick<DueRow, "schedule" | "endPeriod">): string | null {
  if (due.schedule === "ONCE") return ONCE_KEY;
  if (!due.endPeriod) return null;
  return due.schedule === "YEARLY" ? due.endPeriod.slice(0, 4) : due.endPeriod;
}

/** Daftar kunci periode dari `from` sampai `to` (inklusif). */
export function keysBetween(due: Pick<DueRow, "schedule">, from: string, to: string): string[] {
  if (due.schedule === "ONCE") return [ONCE_KEY];
  if (due.schedule === "MONTHLY") return from <= to ? periodRange(from, to) : [];
  const out: string[] = [];
  for (let y = Number(from); y <= Number(to); y++) out.push(String(y));
  return out;
}

export const currentKey = (due: Pick<DueRow, "schedule">, ctx: Pick<DueContext, "current" | "currentYear">) =>
  due.schedule === "MONTHLY" ? ctx.current : due.schedule === "YEARLY" ? ctx.currentYear : ONCE_KEY;

// ───────────── Status ─────────────

export function itemStatus(due: DueRow, rtId: string, key: string, ctx: DueContext): BillItem {
  const base = { dueId: due.id, period: key, households: null, perHousehold: null, dueDate: null, paidAt: null, depositId: null };
  const paid = ctx.bills.get(k(due.id, rtId, key));
  if (paid) {
    const perHousehold = paid.households ? Math.round(paid.amount / paid.households) : null;
    return { ...base, status: "PAID", amount: paid.amount, households: paid.households, perHousehold, paidAt: paid.paidAt, depositId: paid.depositId };
  }

  const notBilled: BillItem = { ...base, status: "NOT_BILLED", amount: 0 };
  const last = lastKey(due);
  if (key < firstKey(due) || (last !== null && key > last)) return notBilled;
  const month = rateMonth(due, key);
  const calc = amountFor(due, rateAt(due, month), rtId, month, ctx);
  if (!calc.amount) return { ...notBilled, households: calc.households, perHousehold: calc.perHousehold };

  const item: BillItem = { ...base, status: "UNPAID", ...calc, dueDate: dueOf(due, key) };
  if (ctx.pending.has(k(due.id, rtId, key))) return { ...item, status: "PENDING" };
  const future = due.schedule === "ONCE" ? due.startPeriod > ctx.current : key > currentKey(due, ctx);
  if (future) return { ...item, status: "FUTURE" };
  return { ...item, status: item.dueDate && ctx.today > item.dueDate ? "OVERDUE" : "UNPAID" };
}

/** Status per periode dalam rentang (untuk tabel status). */
export function itemsBetween(due: DueRow, rtId: string, ctx: DueContext, from: string, to: string) {
  return keysBetween(due, from, to).map((key) => itemStatus(due, rtId, key, ctx));
}

/** Tunggakan: tagihan yang lewat jatuh tempo (yang sedang diverifikasi tidak dihitung). */
export function arrearsOf(due: DueRow, rtId: string, ctx: DueContext) {
  return keysBetween(due, firstKey(due), currentKey(due, ctx))
    .map((key) => itemStatus(due, rtId, key, ctx))
    .filter((i) => i.status === "OVERDUE");
}

/** Tagihan yang bisa dicatat sekarang, urut dari terlama (tunggakan, berjalan, lalu di muka). */
export function payableOf(due: DueRow, rtId: string, ctx: DueContext) {
  const last = lastKey(due);
  const limit = due.schedule === "MONTHLY" ? addMonths(ctx.current, MAX_ADVANCE_MONTHS) : due.schedule === "YEARLY" ? String(Number(ctx.currentYear) + 1) : ONCE_KEY;
  const to = last !== null && last < limit ? last : limit;
  return keysBetween(due, firstKey(due), to)
    .map((key) => itemStatus(due, rtId, key, ctx))
    .filter((i) => i.status === "OVERDUE" || i.status === "UNPAID" || i.status === "FUTURE");
}

// ───────────── Validasi setoran ─────────────

export type ItemInput = { dueId: string; period: string };

const NOT_PAYABLE_REASON: Partial<Record<ItemStatus, string>> = {
  PAID: "sudah lunas",
  PENDING: "sedang menunggu verifikasi",
  NOT_BILLED: "tidak ditagihkan ke RT ini",
};

/** Validasi tagihan yang dicatat sebagai setoran RT; mengembalikan rincian & total. */
export function validateItems(dues: Map<string, DueRow>, rtId: string, ctx: DueContext, items: ItemInput[]) {
  if (!items.length) throw new ApiError(422, "ITEMS_REQUIRED", "Pilih minimal satu tagihan.");
  const byDue = new Map<string, ItemInput[]>();
  for (const it of items) byDue.set(it.dueId, [...(byDue.get(it.dueId) ?? []), it]);

  const out: { dueId: string; period: string; amount: number; households: number | null }[] = [];
  for (const [dueId, list] of byDue) {
    const due = dues.get(dueId);
    if (!due) throw new ApiError(422, "DUE_NOT_FOUND", "Iuran setoran tidak ditemukan.");
    const byKey = new Map(payableOf(due, rtId, ctx).map((i) => [i.period, i]));
    const keys = [...new Set(list.map((i) => i.period))].sort();
    if (keys.length !== list.length) throw new ApiError(422, "DUPLICATE_ITEM", `Periode ${due.name} ada yang dipilih dua kali.`);
    const oldest = payableOf(due, rtId, ctx).map((i) => i.period);
    if (keys.some((key, i) => key !== oldest[i])) {
      throw new ApiError(422, "OLDEST_FIRST", `Setoran ${due.name} harus berurutan dari tunggakan terlama.`);
    }
    for (const key of keys) {
      const it = byKey.get(key);
      if (!it) {
        const reason = NOT_PAYABLE_REASON[itemStatus(due, rtId, key, ctx).status] ?? "di luar rentang yang bisa dicatat";
        throw new ApiError(422, "PERIOD_NOT_PAYABLE", `${due.name} ${periodKeyLabel(due, key)} tidak bisa dicatat (${reason}).`);
      }
      out.push({ dueId, period: key, amount: it.amount, households: it.households });
    }
  }
  return { items: out, amount: out.reduce((s, i) => s + i.amount, 0) };
}
