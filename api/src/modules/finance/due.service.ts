import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import type { AuthUser } from "@/lib/rbac";
import { assertFinance, assertRtBilling, rwBook, type Db } from "./finance.common";
import {
  arrearsOf,
  componentsFor,
  currentKey,
  dueInclude,
  itemsBetween,
  itemStatus,
  loadDueContext,
  ONCE_KEY,
  payableOf,
  periodKeyLabel,
  perHouseholdOf,
  rateAt,
  rateMonth,
  type BillItem,
  type DueContext,
  type DueRow,
  type RateAmount,
  type RateComponent,
} from "./due.engine";
import type { createDueRateSchema, createDueSchema, dueStatusQuery, updateDueSchema } from "./finance.schema";
import { currentPeriod, periodsLabel } from "./period";
import { depositInclude, depositView } from "./deposit.service";

// Iuran setoran RT ke RW (Admin RW): jadwal bulanan / tahunan / sekali bayar, nominal tetap per RT atau
// rincian item per KK (bisa berbeda per RT) yang berlaku mulai bulan tertentu; tagihan yang sudah lewat tidak berubah.

type RtRef = { id: string; code: string; name: string | null };

/** RT aktif, urut kode. */
export const activeRts = (db: Db = prisma): Promise<RtRef[]> =>
  db.rt.findMany({ where: { deletedAt: null }, select: { id: true, code: true, name: true }, orderBy: { code: "asc" } });

export async function loadDue(id: string, db: Db = prisma) {
  const due = await db.rtDue.findFirst({ where: { id, archivedAt: null }, include: dueInclude });
  if (!due) throw errors.notFound("Iuran setoran tidak ditemukan.");
  return due;
}

export const activeDues = (db: Db = prisma) =>
  db.rtDue.findMany({ where: { archivedAt: null }, include: dueInclude, orderBy: [{ position: "asc" }, { createdAt: "asc" }] });

// ───────────── Bentuk response ─────────────

const rtCode = (rts: RtRef[], rtId: string) => rts.find((r) => r.id === rtId)?.code ?? "RT dihapus";

/**
 * Nominal yang berlaku. PER_RT: amounts per RT, total = jumlah semua RT per periode.
 * PER_HOUSEHOLD: components = item per KK (nominal bawaan + rtAmounts khusus RT), perHousehold = jumlah nominal bawaan,
 * perRt = nominal per KK tiap RT bila ada RT yang berbeda (tagihan RT = nominal per KK RT itu × jumlah KK).
 */
function rateView(due: Pick<DueRow, "basis">, rate: DueRow["rates"][number], rts: RtRef[], current: string) {
  const base = { id: rate.id, effectiveFrom: rate.effectiveFrom, canDelete: rate.effectiveFrom > current };
  if (due.basis === "PER_HOUSEHOLD") {
    const components = (rate.amounts as RateComponent[]).map((c) => ({
      label: c.label,
      amount: c.amount,
      rtAmounts: (c.rtAmounts ?? []).map((a) => ({ rtId: a.rtId, rt: rtCode(rts, a.rtId), amount: a.amount })),
    }));
    const varies = components.some((c) => c.rtAmounts.length > 0);
    return {
      ...base,
      amounts: [],
      components,
      perHousehold: perHouseholdOf(rate),
      perRt: varies ? rts.map((rt) => ({ rtId: rt.id, rt: rt.code, perHousehold: perHouseholdOf(rate, rt.id) })) : [],
      total: null,
    };
  }
  const amounts = rate.amounts as RateAmount[];
  return {
    ...base,
    amounts: amounts.map((a) => ({ rtId: a.rtId, rt: rtCode(rts, a.rtId), amount: a.amount })),
    components: [],
    perHousehold: null,
    perRt: [],
    total: amounts.reduce((s, a) => s + a.amount, 0),
  };
}

function dueStatusLabel(due: DueRow, ctx: { today: Date; current: string }) {
  if (due.startPeriod > ctx.current) return "UPCOMING" as const;
  if (due.schedule === "ONCE") return due.dueDate && due.dueDate < ctx.today ? ("ENDED" as const) : ("ACTIVE" as const);
  return due.endPeriod && due.endPeriod < ctx.current ? ("ENDED" as const) : ("ACTIVE" as const);
}

function dueView(due: DueRow, rts: RtRef[], ctx: { today: Date; current: string }) {
  const month = due.schedule === "ONCE" ? due.startPeriod : due.schedule === "YEARLY" ? rateMonth(due, ctx.current.slice(0, 4)) : ctx.current;
  const rate = rateAt(due, month);
  return {
    id: due.id,
    name: due.name,
    description: due.description,
    schedule: due.schedule,
    basis: due.basis,
    startPeriod: due.startPeriod,
    endPeriod: due.endPeriod,
    dueDay: due.dueDay,
    dueMonth: due.dueMonth,
    dueDate: due.dueDate ? due.dueDate.toISOString().slice(0, 10) : null,
    status: dueStatusLabel(due, ctx),
    currentRate: rate ? rateView(due, rate, rts, ctx.current) : null,
    version: due.version,
    createdAt: due.createdAt,
  };
}

/** Ringkasan periode berjalan + tunggakan + total terkumpul untuk satu iuran. */
function dueSummary(due: DueRow, rts: RtRef[], ctx: DueContext, collected: number) {
  const key = currentKey(due, ctx);
  let billed = 0;
  let billedAmount = 0;
  let paid = 0;
  let inArrears = 0;
  let arrearsAmount = 0;
  for (const rt of rts) {
    const item = itemStatus(due, rt.id, key, ctx);
    const st = item.status;
    if (st !== "NOT_BILLED") {
      billed++;
      billedAmount += item.amount;
    }
    if (st === "PAID") paid++;
    const arrears = arrearsOf(due, rt.id, ctx);
    if (arrears.length) {
      inArrears++;
      arrearsAmount += arrears.reduce((s, i) => s + i.amount, 0);
    }
  }
  return { period: key, billed, billedAmount, paid, inArrears, arrearsAmount, collected };
}

export const itemView = (due: Pick<DueRow, "schedule">, i: BillItem) => ({
  period: i.period,
  label: periodKeyLabel(due, i.period),
  status: i.status,
  amount: i.amount,
  households: i.households,
  perHousehold: i.perHousehold,
  dueDate: i.dueDate ? i.dueDate.toISOString().slice(0, 10) : null,
  paidAt: i.paidAt ? i.paidAt.toISOString().slice(0, 10) : null,
  depositId: i.depositId,
});

export function arrearsView(due: Pick<DueRow, "schedule">, items: BillItem[]) {
  return {
    count: items.length,
    amount: items.reduce((s, i) => s + i.amount, 0),
    oldest: items[0]?.period ?? null,
    label: due.schedule === "MONTHLY" ? periodsLabel(items.map((i) => i.period)) : items.map((i) => periodKeyLabel(due, i.period)).join(", "),
  };
}

/** RT yang ditagih iuran ini: semua RT untuk iuran per KK; RT yang pernah diberi nominal > 0 untuk iuran per RT. */
const billedRts = (due: DueRow, rts: RtRef[]) =>
  due.basis === "PER_HOUSEHOLD" ? rts : rts.filter((rt) => due.rates.some((r) => (r.amounts as RateAmount[]).some((a) => a.rtId === rt.id && a.amount > 0)));

// ───────────── Baca ─────────────

export async function listDues(user: AuthUser) {
  assertFinance(user);
  const [dues, rts] = await Promise.all([activeDues(), activeRts()]);
  const ctx = await loadDueContext(dues.map((d) => d.id));
  const collected = await prisma.rtDueBill.groupBy({ by: ["dueId"], where: { dueId: { in: dues.map((d) => d.id) } }, _sum: { amount: true } });
  const collectedOf = (id: string) => collected.find((c) => c.dueId === id)?._sum.amount ?? 0;
  return {
    data: dues.map((d) => ({ ...dueView(d, rts, ctx), summary: dueSummary(d, rts, ctx, collectedOf(d.id)) })),
    meta: { current: ctx.current, rts: rts.length },
  };
}

export async function getDue(user: AuthUser, id: string) {
  assertFinance(user);
  const [due, rts, depositCount] = await Promise.all([loadDue(id), activeRts(), prisma.rtDepositItem.count({ where: { dueId: id } })]);
  const ctx = await loadDueContext([due.id]);
  const current = ctx.current;
  const key = currentKey(due, ctx);
  return {
    ...dueView(due, rts, { today: new Date(), current }),
    rates: due.rates
      .slice()
      .reverse()
      .map((r) => rateView(due, r, rts, current)),
    // Tagihan periode berjalan per RT (iuran per KK: jumlah KK aktif × nominal per KK).
    currentBilling: billedRts(due, rts).map((rt) => {
      const i = itemStatus(due, rt.id, key, ctx);
      return { rtId: rt.id, rt: rt.code, period: key, status: i.status, households: i.households, perHousehold: i.perHousehold, amount: i.amount };
    }),
    hasDeposits: depositCount > 0,
    canDelete: depositCount === 0,
  };
}

// ───────────── Tulis ─────────────

/** Nominal sesuai dasar hitung iuran (amounts per RT atau components per KK; rtAmounts kosong tidak disimpan). */
function amountsFor(basis: DueRow["basis"], input: { amounts?: RateAmount[]; components?: RateComponent[] }) {
  if (basis === "PER_HOUSEHOLD") {
    if (!input.components) throw new ApiError(422, "VALIDATION_ERROR", "Iuran per KK memakai rincian item per KK (components).");
    return input.components.map(({ label, amount, rtAmounts }) => ({ label, amount, ...(rtAmounts?.length && { rtAmounts }) }));
  }
  if (!input.amounts) throw new ApiError(422, "VALIDATION_ERROR", "Iuran per RT memakai nominal per RT (amounts).");
  return input.amounts;
}

/** Semua RT pada nominal (per RT, atau nominal item khusus RT) harus RT aktif. */
async function assertRts(basis: DueRow["basis"], amounts: RateAmount[] | RateComponent[], db: Db) {
  const ids = [
    ...new Set(basis === "PER_RT" ? (amounts as RateAmount[]).map((a) => a.rtId) : (amounts as RateComponent[]).flatMap((c) => (c.rtAmounts ?? []).map((a) => a.rtId))),
  ];
  if (!ids.length) return;
  const found = await db.rt.count({ where: { id: { in: ids }, deletedAt: null } });
  if (found !== ids.length) throw new ApiError(422, "RT_NOT_FOUND", "Sebagian RT tidak ditemukan.");
}

export async function createDue(user: AuthUser, input: z.output<typeof createDueSchema>, actor: Actor) {
  assertFinance(user);
  const id = await prisma.$transaction(async (tx) => {
    const amounts = amountsFor(input.basis, input);
    await assertRts(input.basis, amounts, tx);
    const due = await tx.rtDue.create({
      data: {
        name: input.name,
        description: input.description,
        schedule: input.schedule,
        basis: input.basis,
        startPeriod: input.startPeriod,
        endPeriod: input.schedule === "ONCE" ? null : (input.endPeriod ?? null),
        dueDay: input.schedule === "ONCE" ? null : input.dueDay!,
        dueMonth: input.schedule === "YEARLY" ? input.dueMonth! : null,
        dueDate: input.schedule === "ONCE" ? (input.dueDate ?? null) : null,
        createdById: user.id,
        rates: { create: { effectiveFrom: input.startPeriod, amounts, createdById: user.id } },
      },
    });
    await audit(actor, "DUE_CREATE", "rt_due", due.id, { name: due.name, schedule: due.schedule, basis: due.basis }, tx);
    return due.id;
  });
  return getDue(user, id);
}

export async function updateDue(user: AuthUser, id: string, input: z.output<typeof updateDueSchema>, actor: Actor) {
  assertFinance(user);
  await prisma.$transaction(async (tx) => {
    const due = await loadDue(id, tx);
    if (input.endPeriod !== undefined && input.endPeriod !== null) {
      if (due.schedule === "ONCE") throw new ApiError(422, "VALIDATION_ERROR", "Iuran sekali bayar tidak punya bulan berhenti.");
      if (input.endPeriod < due.startPeriod) throw new ApiError(422, "VALIDATION_ERROR", "Bulan berhenti harus setelah bulan mulai.");
    }
    if (input.dueDate !== undefined && due.schedule !== "ONCE") throw new ApiError(422, "VALIDATION_ERROR", "Batas bayar hanya untuk iuran sekali bayar.");
    if (input.dueDay !== undefined && due.schedule === "ONCE") throw new ApiError(422, "VALIDATION_ERROR", "Iuran sekali bayar memakai batas bayar, bukan tanggal jatuh tempo.");

    const { count } = await tx.rtDue.updateMany({
      where: { id, version: input.version },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.endPeriod !== undefined && { endPeriod: input.endPeriod }),
        ...(input.dueDay !== undefined && { dueDay: input.dueDay }),
        ...(input.dueDate !== undefined && { dueDate: input.dueDate }),
        version: { increment: 1 },
      },
    });
    if (count === 0) throw errors.conflict("Iuran sudah diubah orang lain. Muat ulang lalu coba lagi.");
    await audit(actor, "DUE_UPDATE", "rt_due", id, { fields: Object.keys(input).filter((k) => k !== "version") }, tx);
  });
  return getDue(user, id);
}

/**
 * Nominal baru mulai bulan tertentu. Iuran berulang: mulai bulan ini atau sesudahnya.
 * Iuran sekali bayar hanya punya satu nominal; boleh diganti selama belum ada setoran.
 */
export async function createDueRate(user: AuthUser, id: string, input: z.output<typeof createDueRateSchema>, actor: Actor) {
  assertFinance(user);
  await prisma.$transaction(async (tx) => {
    const due = await loadDue(id, tx);
    const amounts = amountsFor(due.basis, input);
    await assertRts(due.basis, amounts, tx);
    let effectiveFrom = input.effectiveFrom;
    if (due.schedule === "ONCE") {
      if (await tx.rtDepositItem.count({ where: { dueId: id } })) throw new ApiError(422, "DUE_HAS_DEPOSITS", "Nominal iuran sekali bayar tidak bisa diubah setelah ada setoran.");
      effectiveFrom = due.startPeriod;
    } else if (effectiveFrom <= currentPeriod()) {
      throw new ApiError(422, "RATE_IN_PAST", "Nominal baru hanya bisa berlaku mulai bulan berikutnya. Nominal yang sudah berlaku tidak bisa ditimpa.");
    }
    const r = await tx.rtDueRate.upsert({
      where: { dueId_effectiveFrom: { dueId: id, effectiveFrom } },
      update: { amounts, createdById: user.id },
      create: { dueId: id, effectiveFrom, amounts, createdById: user.id },
    });
    await audit(actor, "DUE_RATE_SET", "rt_due_rate", r.id, { dueId: id, effectiveFrom, amounts }, tx);
  });
  return getDue(user, id);
}

export async function deleteDueRate(user: AuthUser, id: string, rateId: string, actor: Actor) {
  assertFinance(user);
  const due = await loadDue(id);
  const r = due.rates.find((x) => x.id === rateId);
  if (!r) throw errors.notFound("Nominal tidak ditemukan.");
  if (r.effectiveFrom <= currentPeriod()) throw new ApiError(422, "RATE_ACTIVE", "Nominal yang sudah berlaku tidak bisa dihapus. Buat nominal baru untuk bulan berikutnya.");
  await prisma.$transaction(async (tx) => {
    await tx.rtDueRate.delete({ where: { id: rateId } });
    await audit(actor, "DUE_RATE_DELETE", "rt_due_rate", rateId, { dueId: id, effectiveFrom: r.effectiveFrom }, tx);
  });
  return getDue(user, id);
}

/** Hapus iuran yang belum pernah disetor. Iuran yang sudah ada setorannya dihentikan lewat bulan berhenti. */
export async function deleteDue(user: AuthUser, id: string, actor: Actor) {
  assertFinance(user);
  await prisma.$transaction(async (tx) => {
    const due = await loadDue(id, tx);
    if (await tx.rtDepositItem.count({ where: { dueId: id } })) {
      throw new ApiError(422, "DUE_HAS_DEPOSITS", "Iuran ini sudah punya setoran. Hentikan dengan mengisi bulan berhenti agar riwayatnya tetap tersimpan.");
    }
    await tx.rtDue.update({ where: { id }, data: { archivedAt: new Date() } });
    await audit(actor, "DUE_DELETE", "rt_due", id, { name: due.name }, tx);
  });
}

// ───────────── Status per RT ─────────────

/**
 * Tabel status setoran per RT. Bulanan: Jan–Des tahun yang dipilih (bawaan: tahun berjalan);
 * tahunan: 5 tahun sampai tahun yang dipilih; sekali bayar: satu status.
 * Tunggakan di luar rentang yang ditampilkan (mis. tahun lalu) dikembalikan sebagai otherArrears.
 */
export async function dueStatus(user: AuthUser, id: string, query: z.output<typeof dueStatusQuery>) {
  assertFinance(user);
  const [due, rts, paid] = await Promise.all([
    loadDue(id),
    activeRts(),
    prisma.rtDueBill.groupBy({ by: ["rtId"], where: { dueId: id }, _sum: { amount: true } }),
  ]);
  const ctx = await loadDueContext([due.id]);
  let from: string;
  let to: string;
  const year = query.year ?? Number(ctx.currentYear);
  if (due.schedule === "MONTHLY") {
    from = `${year}-01`;
    to = `${year}-12`;
  } else if (due.schedule === "YEARLY") {
    to = String(query.year ?? Number(ctx.currentYear));
    from = String(Number(to) - 4);
  } else {
    from = to = ONCE_KEY;
  }

  const rows = billedRts(due, rts).map((rt) => {
    const arrears = arrearsOf(due, rt.id, ctx);
    const now = itemStatus(due, rt.id, currentKey(due, ctx), ctx);
    return {
      rtId: rt.id,
      rt: rt.code,
      name: rt.name,
      amount: now.amount,
      households: now.households,
      perHousehold: now.perHousehold,
      items: itemsBetween(due, rt.id, ctx, from, to).map((i) => itemView(due, i)),
      arrears: arrearsView(due, arrears),
      otherArrears: {
        ...arrearsView(due, arrears.filter((i) => i.period < from || i.period > to)),
        years: [...new Set(arrears.filter((i) => i.period < from || i.period > to).map((i) => Number(i.period.slice(0, 4))))],
      },
      // Total yang sudah lunas dari RT ini untuk iuran ini (semua periode).
      paidTotal: paid.find((x) => x.rtId === rt.id)?._sum.amount ?? 0,
    };
  });
  const inArrears = rows.filter((r) => r.arrears.count > 0);
  const summary = {
    rts: rows.length,
    paidUp: rows.length - inArrears.length,
    inArrears: inArrears.length,
    arrearsAmount: inArrears.reduce((s, r) => s + r.arrears.amount, 0),
  };
  return {
    due: dueView(due, rts, ctx),
    data: rows,
    meta: { from, to, current: ctx.current, year, firstYear: Number(due.startPeriod.slice(0, 4)), summary },
  };
}

/** Semua tagihan satu RT: yang bisa dibayar, tunggakan, status per periode, riwayat setoran. */
async function billsFor(rtId: string) {
  const rt = await prisma.rt.findFirst({ where: { id: rtId, deletedAt: null }, select: { id: true, code: true, name: true } });
  if (!rt) throw errors.notFound("RT tidak ditemukan.");
  const dues = await activeDues();
  const ctx = await loadDueContext(
    dues.map((d) => d.id),
    [rt.id],
  );
  const deposits = await prisma.rtDeposit.findMany({ where: { rtId: rt.id }, include: depositInclude, orderBy: { createdAt: "desc" }, take: 50 });
  return {
    rt,
    dues: dues
      .map((d) => ({ due: d, payable: payableOf(d, rt.id, ctx), arrears: arrearsOf(d, rt.id, ctx), current: itemStatus(d, rt.id, currentKey(d, ctx), ctx) }))
      .filter((x) => x.payable.length || x.arrears.length || x.current.status !== "NOT_BILLED")
      .map(({ due, payable, arrears, current }) => ({
        id: due.id,
        name: due.name,
        description: due.description,
        schedule: due.schedule,
        // Iuran per KK: rincian item per KK yang berlaku untuk RT ini pada periode berjalan.
        breakdown: due.basis === "PER_HOUSEHOLD" ? componentsFor(rateAt(due, rateMonth(due, current.period)), rt.id) : null,
        current: itemView(due, current),
        payable: payable.map((i) => itemView(due, i)),
        arrears: arrearsView(due, arrears),
      })),
    totals: {
      arrearsCount: dues.reduce((n, d) => n + arrearsOf(d, rt.id, ctx).length, 0),
      arrearsAmount: dues.reduce((n, d) => n + arrearsOf(d, rt.id, ctx).reduce((s, i) => s + i.amount, 0), 0),
      pending: deposits.filter((x) => x.status === "PENDING").length,
    },
    deposits: deposits.map(depositView),
  };
}

/** Admin RW: tagihan satu RT (untuk mencatat / memverifikasi setoran). */
export async function rtBills(user: AuthUser, rtId: string) {
  assertFinance(user);
  return billsFor(rtId);
}

/** Pengurus RT: tagihan dari RW untuk RT-nya + rekening tujuan setoran. */
export async function myBills(user: AuthUser) {
  const rtId = assertRtBilling(user);
  const [bills, book] = await Promise.all([billsFor(rtId), rwBook()]);
  return {
    ...bills,
    payTo: { bankName: book.bankName, accountNumber: book.accountNumber, accountName: book.accountName, note: book.paymentNote },
  };
}

/** Tunggakan setoran per RT untuk semua iuran aktif (ringkasan beranda). */
export async function depositArrears(db: Db = prisma) {
  const [dues, rts] = await Promise.all([activeDues(db), activeRts(db)]);
  const ctx = await loadDueContext(
    dues.map((d) => d.id),
    undefined,
    db,
  );
  const perRt = rts.map((rt) => ({ rt, amount: dues.flatMap((d) => arrearsOf(d, rt.id, ctx)).reduce((s, i) => s + i.amount, 0) }));
  return {
    dues: dues.length,
    rts: rts.length,
    inArrears: perRt.filter((x) => x.amount > 0).length,
    arrearsAmount: perRt.reduce((s, x) => s + x.amount, 0),
    pendingVerification: await db.rtDeposit.count({ where: { status: "PENDING" } }),
  };
}
