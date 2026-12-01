import type { CashBook, Prisma } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { deletePrivateFile, getPrivateFile } from "@/lib/storage";
import type { UploadedFile } from "@/lib/upload";
import type { AuthUser } from "@/lib/rbac";
import { assertPeriodOpen, bookOf, lastClosedPeriod, storeProof } from "./finance.common";
import type { createTransactionSchema, listTransactionsQuery, updateTransactionSchema } from "./finance.schema";
import { periodBounds, periodOf, todayWib } from "./period";

// Kas RW: pemasukan & pengeluaran dengan bukti. Transaksi setoran RT dibuat otomatis dan hanya bisa dibatalkan
// lewat setorannya. Transaksi di bulan yang sudah ditutup terkunci.

const include = { createdBy: { select: { name: true } }, deposit: { select: { id: true } } } satisfies Prisma.TransactionInclude;
type Row = Prisma.TransactionGetPayload<{ include: typeof include }>;

function view(t: Row, closed: string | null) {
  const locked = closed !== null && periodOf(t.date, true) <= closed;
  return {
    id: t.id,
    type: t.type,
    source: t.source,
    amount: t.amount,
    description: t.description,
    date: t.date.toISOString().slice(0, 10),
    hasProof: Boolean(t.proofKey),
    proofType: t.proofType,
    createdBy: t.createdBy.name,
    depositId: t.deposit?.id ?? null,
    locked,
    canEdit: t.source === "MANUAL" && !locked,
    createdAt: t.createdAt,
    version: t.version,
  };
}

export async function listTransactions(user: AuthUser, query: z.output<typeof listTransactionsQuery>) {
  const book = await bookOf(user);
  const where: Prisma.TransactionWhereInput = {
    bookId: book.id,
    deletedAt: null,
    ...(query.period && { date: periodBounds(query.period) }),
    ...(query.type && { type: query.type }),
    ...(query.q && { description: { contains: query.q, mode: "insensitive" } }),
  };
  const [rows, total, sums, closed] = await Promise.all([
    prisma.transaction.findMany({ where, include, orderBy: [{ date: "desc" }, { createdAt: "desc" }], skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    prisma.transaction.count({ where }),
    prisma.transaction.groupBy({ by: ["type"], where, _sum: { amount: true } }),
    lastClosedPeriod(book.id),
  ]);
  const sum = (type: "IN" | "OUT") => sums.find((s) => s.type === type)?._sum.amount ?? 0;
  return {
    data: rows.map((t) => view(t, closed)),
    meta: { page: query.page, pageSize: query.pageSize, total, income: sum("IN"), expense: sum("OUT"), lastClosed: closed },
  };
}

/** Tanggal transaksi: tidak di masa depan, tidak sebelum awal pembukuan, dan bulannya belum ditutup. */
async function assertDateAllowed(book: CashBook, date: Date) {
  if (date > todayWib()) throw new ApiError(422, "FUTURE_DATE", "Tanggal transaksi tidak boleh di masa depan.");
  if (periodOf(date, true) < book.billingStart) throw new ApiError(422, "BEFORE_START", "Tanggal sebelum awal pembukuan kas.");
  await assertPeriodOpen(book.id, periodOf(date, true));
}

export async function createTransaction(user: AuthUser, input: z.output<typeof createTransactionSchema>, file: UploadedFile | null, actor: Actor) {
  const book = await bookOf(user);
  await assertDateAllowed(book, input.date);
  const proof = file ? await storeProof(file) : null;
  try {
    const t = await prisma.$transaction(async (tx) => {
      await assertPeriodOpen(book.id, periodOf(input.date, true), tx);
      const t = await tx.transaction.create({
        data: { ...input, bookId: book.id, source: "MANUAL", proofKey: proof?.key, proofType: proof?.type, createdById: user.id },
        include,
      });
      await audit(actor, "CASH_CREATE", "transaction", t.id, { type: t.type, amount: t.amount }, tx);
      return t;
    });
    return view(t, await lastClosedPeriod(book.id));
  } catch (e) {
    if (proof) await deletePrivateFile(proof.key);
    throw e;
  }
}

async function loadEditable(book: CashBook, id: string) {
  const t = await prisma.transaction.findFirst({ where: { id, bookId: book.id, deletedAt: null } });
  if (!t) throw errors.notFound("Transaksi tidak ditemukan.");
  if (t.source !== "MANUAL") throw new ApiError(422, "DEPOSIT_TRANSACTION", "Transaksi setoran RT dibuat otomatis. Batalkan lewat setorannya.");
  await assertPeriodOpen(book.id, periodOf(t.date, true));
  return t;
}

export async function updateTransaction(user: AuthUser, id: string, input: z.output<typeof updateTransactionSchema>, file: UploadedFile | null, actor: Actor) {
  const book = await bookOf(user);
  const current = await loadEditable(book, id);
  if (input.date) await assertDateAllowed(book, input.date);
  const proof = file ? await storeProof(file) : null;
  const replaceProof = Boolean(proof) || input.removeProof === true;
  try {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.transaction.updateMany({
        where: { id, version: input.version, deletedAt: null },
        data: {
          ...(input.type && { type: input.type }),
          ...(input.amount !== undefined && { amount: input.amount }),
          ...(input.description && { description: input.description }),
          ...(input.date && { date: input.date }),
          ...(replaceProof && { proofKey: proof?.key ?? null, proofType: proof?.type ?? null }),
          version: { increment: 1 },
        },
      });
      if (count === 0) throw errors.conflict("Transaksi sudah diubah orang lain. Muat ulang lalu coba lagi.");
      await audit(actor, "CASH_UPDATE", "transaction", id, { amount: input.amount, date: input.date }, tx);
    });
  } catch (e) {
    if (proof) await deletePrivateFile(proof.key);
    throw e;
  }
  if (replaceProof && current.proofKey) await deletePrivateFile(current.proofKey);
  const t = await prisma.transaction.findUniqueOrThrow({ where: { id }, include });
  return view(t, await lastClosedPeriod(book.id));
}

export async function deleteTransaction(user: AuthUser, id: string, actor: Actor) {
  const book = await bookOf(user);
  const t = await loadEditable(book, id);
  await prisma.$transaction(async (tx) => {
    await tx.transaction.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(actor, "CASH_DELETE", "transaction", id, { type: t.type, amount: t.amount, description: t.description }, tx);
  });
}

export async function transactionProof(user: AuthUser, id: string) {
  const book = await bookOf(user);
  const t = await prisma.transaction.findFirst({ where: { id, bookId: book.id, deletedAt: null } });
  if (!t?.proofKey) throw errors.notFound("Bukti transaksi tidak tersedia.");
  return { buffer: await getPrivateFile(t.proofKey), type: t.proofType ?? "application/octet-stream", name: `bukti-transaksi-${t.date.toISOString().slice(0, 10)}` };
}
