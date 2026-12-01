import { Prisma, type DepositStatus } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { deletePrivateFile, getPrivateFile } from "@/lib/storage";
import type { UploadedFile } from "@/lib/upload";
import type { AuthUser } from "@/lib/rbac";
import { assertPeriodOpen, assertRtBilling, assertRwFullFinance, bookOf, rwBook, storeProof, type Db } from "./finance.common";
import { dueInclude, loadDueContext, periodKeyLabel, validateItems, type DueRow } from "./due.engine";
import type { listDepositsQuery, myDepositsQuery, recordDepositSchema, submitDepositSchema } from "./finance.schema";
import { periodOf, periodsLabel, todayWib } from "./period";
import { fireAndForget, notifyStaff, rwStaffIds } from "@/modules/notifications/staff-notification.service";

// Setoran RT ke RW (alur billing RT → RW):
//  • Pengurus RT (izin "Bayar tagihan RW") mengirim setoran beserta bukti → PENDING → Admin RW menyetujui / menolak.
//  • Admin RW juga bisa mencatat setoran langsung (mis. tunai diterima di balai RW) → langsung lunas.
// Setoran yang lunas melunasi tagihannya (rt_due_bills) dan otomatis menjadi pemasukan kas RW.
// Salah catat dibatalkan (void) dengan alasan.

export const depositCode = (code: number) => `SET-${String(code).padStart(6, "0")}`;

export const depositInclude = {
  rt: { select: { id: true, code: true } },
  recordedBy: { select: { name: true, role: true } },
  reviewedBy: { select: { name: true } },
  voidedBy: { select: { name: true } },
  items: { include: { due: { select: { name: true, schedule: true } } }, orderBy: [{ dueId: "asc" }, { period: "asc" }] },
} satisfies Prisma.RtDepositInclude;
type DepositRow = Prisma.RtDepositGetPayload<{ include: typeof depositInclude }>;

/** "IPL RW Agu–Okt 2026; Sumbangan HUT RI". */
export function itemsLabel(items: { dueId: string; period: string; due: { name: string; schedule: DueRow["schedule"] } }[]) {
  const byDue = new Map<string, typeof items>();
  for (const it of items) byDue.set(it.dueId, [...(byDue.get(it.dueId) ?? []), it]);
  return [...byDue.values()]
    .map((list) => {
      const due = list[0].due;
      if (due.schedule === "ONCE") return due.name;
      const periods = list.map((i) => i.period);
      return `${due.name} ${due.schedule === "MONTHLY" ? periodsLabel(periods) : periods.map((p) => periodKeyLabel(due, p)).join(", ")}`;
    })
    .join("; ");
}

export function depositView(d: DepositRow) {
  return {
    id: d.id,
    code: depositCode(d.code),
    rt: { id: d.rt.id, code: d.rt.code },
    items: d.items.map((i) => ({
      dueId: i.dueId,
      dueName: i.due.name,
      period: i.period,
      label: periodKeyLabel(i.due, i.period),
      amount: i.amount,
      /** Iuran per KK: jumlah KK yang ditagihkan. */
      households: i.households,
    })),
    itemsLabel: itemsLabel(d.items),
    amount: d.amount,
    method: d.method,
    status: d.status,
    paidAt: d.paidAt.toISOString().slice(0, 10),
    hasProof: Boolean(d.proofKey),
    proofType: d.proofType,
    note: d.note,
    /** RT = dikirim pengurus RT (perlu verifikasi), RW = dicatat langsung Admin RW. */
    submittedVia: d.recordedBy.role === "RT_ADMIN" ? ("RT" as const) : ("RW" as const),
    recordedBy: d.recordedBy.name,
    reviewNote: d.reviewNote,
    reviewedBy: d.reviewedBy?.name ?? null,
    reviewedAt: d.reviewedAt,
    voidNote: d.voidNote,
    voidedBy: d.voidedBy?.name ?? null,
    voidedAt: d.voidedAt,
    createdAt: d.createdAt,
    version: d.version,
  };
}

async function loadDeposit(id: string, db: Db = prisma, rtId?: string) {
  const d = await db.rtDeposit.findFirst({ where: { id, ...(rtId && { rtId }) }, include: depositInclude });
  if (!d) throw errors.notFound("Setoran tidak ditemukan.");
  return d;
}

const proofOf = async (d: DepositRow) => {
  if (!d.proofKey) throw errors.notFound("Bukti setoran tidak tersedia.");
  return { buffer: await getPrivateFile(d.proofKey), type: d.proofType ?? "application/octet-stream", name: `bukti-${depositCode(d.code)}` };
};

/** Validasi tanggal bayar: tidak di masa depan. */
function assertPaidAt(paidAt: Date) {
  if (paidAt > todayWib()) throw new ApiError(422, "FUTURE_DATE", "Tanggal bayar tidak boleh di masa depan.");
}

/** Validasi tagihan yang dipilih untuk RT (yang lunas / sedang diverifikasi ditolak). */
async function validateFor(tx: Prisma.TransactionClient, rtId: string, items: { dueId: string; period: string }[]) {
  const dues = await tx.rtDue.findMany({ where: { archivedAt: null }, include: dueInclude });
  const ctx = await loadDueContext(
    dues.map((d) => d.id),
    [rtId],
    tx,
  );
  return validateItems(new Map(dues.map((d) => [d.id, d])), rtId, ctx, items);
}

/** Lunasi tagihan setoran & catat pemasukan kas RW pada tanggal kas tertentu. */
async function settle(tx: Prisma.TransactionClient, d: { id: string; rtId: string; amount: number; paidAt: Date }, rtCode: string, cashDate: Date, userId: string) {
  const items = await tx.rtDepositItem.findMany({ where: { depositId: d.id }, include: { due: { select: { name: true, schedule: true } } } });
  try {
    await tx.rtDueBill.createMany({
      data: items.map((i) => ({ dueId: i.dueId, rtId: d.rtId, period: i.period, amount: i.amount, households: i.households, paidAt: d.paidAt, depositId: d.id })),
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ApiError(409, "ALREADY_PAID", "Sebagian tagihan sudah lunas lewat setoran lain. Muat ulang lalu periksa kembali.");
    }
    throw e;
  }
  const book = await rwBook(tx);
  const t = await tx.transaction.create({
    data: {
      bookId: book.id,
      type: "IN",
      source: "DEPOSIT",
      amount: d.amount,
      description: `Setoran ${rtCode} · ${itemsLabel(items)}`.slice(0, 500),
      date: cashDate,
      createdById: userId,
    },
  });
  await tx.rtDeposit.update({ where: { id: d.id }, data: { transactionId: t.id } });
}

// ───────────── Admin RW ─────────────

export async function listDeposits(user: AuthUser, query: z.output<typeof listDepositsQuery>) {
  await bookOf(user);
  const where: Prisma.RtDepositWhereInput = {
    ...(query.rtId && { rtId: query.rtId }),
    ...(query.status && { status: query.status }),
    ...(query.dueId && { items: { some: { dueId: query.dueId } } }),
  };
  const [rows, total, pending] = await prisma.$transaction([
    prisma.rtDeposit.findMany({
      where,
      include: depositInclude,
      // Antrean verifikasi: yang terlama di atas; riwayat: yang terbaru di atas.
      orderBy: query.status === "PENDING" ? [{ createdAt: "asc" }] : [{ createdAt: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.rtDeposit.count({ where }),
    prisma.rtDeposit.count({ where: { status: "PENDING" } }),
  ]);
  return { data: rows.map(depositView), meta: { page: query.page, pageSize: query.pageSize, total, pending } };
}

export async function getDeposit(user: AuthUser, id: string) {
  await bookOf(user);
  return depositView(await loadDeposit(id));
}

export async function depositProof(user: AuthUser, id: string) {
  await bookOf(user);
  return proofOf(await loadDeposit(id));
}

/** Admin RW mencatat setoran yang sudah diterima: langsung lunas & masuk kas RW pada tanggal terima. */
export async function recordDeposit(user: AuthUser, input: z.output<typeof recordDepositSchema>, file: UploadedFile | null, actor: Actor) {
  const book = await bookOf(user);
  assertPaidAt(input.paidAt);
  const paidPeriod = periodOf(input.paidAt, true);
  if (paidPeriod < book.billingStart) throw new ApiError(422, "BEFORE_START", "Tanggal terima sebelum awal pembukuan kas RW.");
  const rt = await prisma.rt.findFirst({ where: { id: input.rtId, deletedAt: null }, select: { id: true, code: true } });
  if (!rt) throw errors.notFound("RT tidak ditemukan.");

  const proof = file ? await storeProof(file) : null;
  try {
    const id = await prisma.$transaction(
      async (tx) => {
        await assertPeriodOpen(book.id, paidPeriod, tx);
        const v = await validateFor(tx, rt.id, input.items);
        const d = await tx.rtDeposit.create({
          data: {
            rtId: rt.id,
            amount: v.amount,
            method: input.method,
            status: "RECORDED",
            paidAt: input.paidAt,
            proofKey: proof?.key,
            proofType: proof?.type,
            note: input.note,
            recordedById: user.id,
            reviewedById: user.id,
            reviewedAt: new Date(),
            items: { create: v.items },
          },
        });
        await settle(tx, d, rt.code, input.paidAt, user.id);
        await audit(actor, "DEPOSIT_RECORD", "rt_deposit", d.id, { rt: rt.code, items: v.items.length, amount: v.amount, method: input.method }, tx);
        return d.id;
      },
      { isolationLevel: "Serializable" },
    );
    return getDeposit(user, id);
  } catch (e) {
    if (proof) await deletePrivateFile(proof.key);
    throw e;
  }
}

/** Verifikasi setoran yang dikirim RT. Disetujui → lunas & masuk kas RW pada tanggal verifikasi. */
async function review(user: AuthUser, id: string, version: number, to: Extract<DepositStatus, "RECORDED" | "REJECTED">, note: string | null, actor: Actor) {
  const book = await bookOf(user);
  await prisma.$transaction(
    async (tx) => {
      const d = await loadDeposit(id, tx);
      if (d.status !== "PENDING") throw new ApiError(422, "NOT_PENDING", "Setoran ini sudah diproses.");
      const today = todayWib();
      if (to === "RECORDED") await assertPeriodOpen(book.id, periodOf(today, true), tx);
      const { count } = await tx.rtDeposit.updateMany({
        where: { id, version, status: "PENDING" },
        data: { status: to, reviewNote: note, reviewedById: user.id, reviewedAt: new Date(), version: { increment: 1 } },
      });
      if (count === 0) throw errors.conflict("Setoran sudah diproses orang lain. Muat ulang lalu coba lagi.");
      if (to === "RECORDED") await settle(tx, d, d.rt.code, today, user.id);
      await audit(actor, to === "RECORDED" ? "DEPOSIT_APPROVE" : "DEPOSIT_REJECT", "rt_deposit", id, { rt: d.rt.code, amount: d.amount, note }, tx);
    },
    { isolationLevel: "Serializable" },
  );
  return getDeposit(user, id);
}

export const approveDeposit = (user: AuthUser, id: string, version: number, actor: Actor) => review(user, id, version, "RECORDED", null, actor);
export const rejectDeposit = (user: AuthUser, id: string, version: number, note: string, actor: Actor) => review(user, id, version, "REJECTED", note, actor);

/** Batalkan setoran yang sudah lunas (salah catat): tagihan kembali belum lunas & pemasukan kas RW dihapus. */
export async function voidDeposit(user: AuthUser, id: string, version: number, note: string, actor: Actor) {
  assertRwFullFinance(user);
  const book = await bookOf(user);
  await prisma.$transaction(async (tx) => {
    const d = await loadDeposit(id, tx);
    if (d.status !== "RECORDED") throw new ApiError(422, "NOT_RECORDED", "Hanya setoran yang sudah lunas yang bisa dibatalkan.");
    if (d.transactionId) {
      const t = await tx.transaction.findUniqueOrThrow({ where: { id: d.transactionId } });
      await assertPeriodOpen(book.id, periodOf(t.date, true), tx);
    }
    const { count } = await tx.rtDeposit.updateMany({
      where: { id, version, status: "RECORDED" },
      data: { status: "VOID", voidNote: note, voidedById: user.id, voidedAt: new Date(), version: { increment: 1 } },
    });
    if (count === 0) throw errors.conflict("Setoran sudah berubah. Muat ulang lalu coba lagi.");
    await tx.rtDueBill.deleteMany({ where: { depositId: id } });
    if (d.transactionId) await tx.transaction.update({ where: { id: d.transactionId }, data: { deletedAt: new Date() } });
    await audit(actor, "DEPOSIT_VOID", "rt_deposit", id, { rt: d.rt.code, amount: d.amount, note }, tx);
  });
  return getDeposit(user, id);
}

// ───────────── Pengurus RT ─────────────

export async function myDeposits(user: AuthUser, query: z.output<typeof myDepositsQuery>) {
  const rtId = assertRtBilling(user);
  const where: Prisma.RtDepositWhereInput = { rtId, ...(query.status && { status: query.status }) };
  const [rows, total] = await prisma.$transaction([
    prisma.rtDeposit.findMany({ where, include: depositInclude, orderBy: { createdAt: "desc" }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    prisma.rtDeposit.count({ where }),
  ]);
  return { data: rows.map(depositView), meta: { page: query.page, pageSize: query.pageSize, total } };
}

export async function myDepositProof(user: AuthUser, id: string) {
  const rtId = assertRtBilling(user);
  return proofOf(await loadDeposit(id, prisma, rtId));
}

/** Pengurus RT mengirim setoran (transfer / tunai) beserta bukti; menunggu verifikasi Admin RW. */
export async function submitDeposit(user: AuthUser, input: z.output<typeof submitDepositSchema>, file: UploadedFile | null, actor: Actor) {
  const rtId = assertRtBilling(user);
  assertPaidAt(input.paidAt);
  if (input.method === "TRANSFER" && !file) throw new ApiError(422, "PROOF_REQUIRED", "Unggah bukti transfer (foto atau PDF).");
  const proof = file ? await storeProof(file) : null;
  try {
    const id = await prisma.$transaction(
      async (tx) => {
        const v = await validateFor(tx, rtId, input.items);
        const d = await tx.rtDeposit.create({
          data: {
            rtId,
            amount: v.amount,
            method: input.method,
            status: "PENDING",
            paidAt: input.paidAt,
            proofKey: proof?.key,
            proofType: proof?.type,
            note: input.note,
            recordedById: user.id,
            items: { create: v.items },
          },
        });
        await audit(actor, "DEPOSIT_SUBMIT", "rt_deposit", d.id, { items: v.items.length, amount: v.amount, method: input.method }, tx);
        return d.id;
      },
      { isolationLevel: "Serializable" },
    );
    const view = depositView(await loadDeposit(id));
    fireAndForget(async () => {
      const rt = await prisma.rt.findUniqueOrThrow({ where: { id: rtId }, select: { code: true } });
      await notifyStaff(await rwStaffIds(["FULL", "BENDAHARA"]), {
        type: "DEPOSIT_SUBMITTED",
        title: "Setoran RT menunggu verifikasi",
        body: `${rt.code} mengirim setoran Rp ${view.amount.toLocaleString("id-ID")}.`,
        refId: id,
      });
    });
    return view;
  } catch (e) {
    if (proof) await deletePrivateFile(proof.key);
    throw e;
  }
}

/** Batalkan kiriman yang belum diverifikasi. */
export async function cancelMyDeposit(user: AuthUser, id: string, actor: Actor) {
  const rtId = assertRtBilling(user);
  const d = await loadDeposit(id, prisma, rtId);
  const { count } = await prisma.rtDeposit.updateMany({ where: { id, rtId, status: "PENDING" }, data: { status: "CANCELLED", version: { increment: 1 } } });
  if (count === 0) throw new ApiError(422, "NOT_PENDING", "Setoran ini sudah diproses RW dan tidak bisa dibatalkan.");
  await audit(actor, "DEPOSIT_CANCEL", "rt_deposit", id, { amount: d.amount });
}
