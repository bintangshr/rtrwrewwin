import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import type { AuthUser } from "@/lib/rbac";
import { currentRw } from "@/modules/settings/rw-profile.service";
import type { CashBook } from "@prisma/client";
import { assertRwFullFinance, bookOf, lastClosedPeriod, type Db } from "./finance.common";
import { addMonths, currentPeriod, periodBounds, periodLabel, periodRange } from "./period";
import { depositArrears } from "./due.service";

// Laporan kas RW: saldo, arus kas bulanan, tutup buku, dan export Excel.

type MonthTotals = { income: number; expense: number };

/** Total pemasukan & pengeluaran per bulan (transaksi yang tidak dihapus). */
async function monthlyTotals(bookId: string, db: Db = prisma): Promise<Map<string, MonthTotals>> {
  const rows = await db.$queryRaw<{ period: string; type: "IN" | "OUT"; total: bigint }[]>`
    SELECT to_char("date", 'YYYY-MM') AS period, "type", SUM("amount")::bigint AS total
    FROM "transactions"
    WHERE "book_id" = ${bookId}::uuid AND "deleted_at" IS NULL
    GROUP BY 1, 2`;
  const map = new Map<string, MonthTotals>();
  for (const r of rows) {
    const m = map.get(r.period) ?? { income: 0, expense: 0 };
    if (r.type === "IN") m.income = Number(r.total);
    else m.expense = Number(r.total);
    map.set(r.period, m);
  }
  return map;
}

/** Laporan per bulan dari awal pembukuan s.d. bulan berjalan; bulan yang ditutup memakai angka beku. */
async function buildMonths(book: CashBook, db: Db = prisma) {
  const setting = book;
  const [totals, closedRows] = await Promise.all([
    monthlyTotals(book.id, db),
    db.financeReport.findMany({ where: { bookId: book.id }, include: { closedBy: { select: { name: true } } } }),
  ]);
  const closed = new Map(closedRows.map((r) => [r.period, r]));
  const current = currentPeriod();
  const months = [];
  let balance = setting.openingBalance;
  for (const period of setting.billingStart <= current ? periodRange(setting.billingStart, current) : []) {
    const frozen = closed.get(period);
    const t = totals.get(period) ?? { income: 0, expense: 0 };
    const row = frozen
      ? { period, opening: frozen.opening, income: frozen.income, expense: frozen.expense, closing: frozen.closing }
      : { period, opening: balance, income: t.income, expense: t.expense, closing: balance + t.income - t.expense };
    months.push({ ...row, closed: frozen ? { at: frozen.closedAt, by: frozen.closedBy.name } : null });
    balance = row.closing;
  }
  return { setting, months, balance, current };
}

export async function financeSummary(user: AuthUser) {
  const book = await bookOf(user);
  const { setting, months, balance, current } = await buildMonths(book);
  const deposits = await depositArrears();
  const thisMonth = months.find((m) => m.period === current) ?? { income: 0, expense: 0 };
  const lastClosed = [...months].reverse().find((m) => m.closed)?.period ?? null;

  return {
    balance,
    billingStart: setting.billingStart,
    thisMonth: { period: current, income: thisMonth.income, expense: thisMonth.expense },
    cashflow: periodRange(addMonths(current, -5), current).map((p) => {
      const m = months.find((x) => x.period === p);
      return { period: p, income: m?.income ?? 0, expense: m?.expense ?? 0 };
    }),
    deposits,
    lastClosed,
    openPeriodsToClose: months.filter((m) => !m.closed && m.period < current).length,
  };
}

export async function financeReports(user: AuthUser, year?: number) {
  const book = await bookOf(user);
  const { months, current } = await buildMonths(book);
  const lastClosed = [...months].reverse().find((m) => m.closed)?.period ?? null;
  const nextToClose = months.find((m) => !m.closed)?.period ?? null;
  return {
    data: months
      .filter((m) => !year || m.period.startsWith(String(year)))
      .reverse()
      .map((m) => ({
        ...m,
        canClose: m.period === nextToClose && m.period < current,
        canReopen: m.period === lastClosed,
      })),
    meta: { current, lastClosed, years: [...new Set(months.map((m) => Number(m.period.slice(0, 4))))].reverse() },
  };
}

/** Tutup buku bulan yang sudah lewat, berurutan dari bulan terlama yang belum ditutup. */
export async function closePeriod(user: AuthUser, period: string, actor: Actor) {
  const book = await bookOf(user);
  await prisma.$transaction(
    async (tx) => {
      const { months, current } = await buildMonths(book, tx);
      const m = months.find((x) => x.period === period);
      if (!m) throw errors.notFound("Bulan tidak ada dalam pembukuan.");
      if (m.closed) throw new ApiError(422, "ALREADY_CLOSED", "Bulan ini sudah ditutup.");
      if (period >= current) throw new ApiError(422, "MONTH_NOT_OVER", "Bulan berjalan belum bisa ditutup.");
      const firstOpen = months.find((x) => !x.closed)!.period;
      if (period !== firstOpen) throw new ApiError(422, "CLOSE_IN_ORDER", `Tutup buku harus berurutan. Tutup ${periodLabel(firstOpen)} terlebih dahulu.`);
      await tx.financeReport.create({
        data: { bookId: book.id, period, opening: m.opening, income: m.income, expense: m.expense, closing: m.closing, closedById: user.id },
      });
      await audit(actor, "FINANCE_CLOSE", "cash_book", book.id, { period, closing: m.closing }, tx);
    },
    { isolationLevel: "Serializable" },
  );
  return financeReports(user);
}

/** Buka kembali bulan terakhir yang ditutup (mis. ada koreksi). Hanya Ketua RW. */
export async function reopenPeriod(user: AuthUser, period: string, actor: Actor) {
  assertRwFullFinance(user);
  const book = await bookOf(user);
  await prisma.$transaction(async (tx) => {
    const last = await lastClosedPeriod(book.id, tx);
    if (last !== period) throw new ApiError(422, "REOPEN_LATEST_ONLY", "Hanya bulan terakhir yang ditutup yang bisa dibuka kembali.");
    await tx.financeReport.delete({ where: { bookId_period: { bookId: book.id, period } } });
    await audit(actor, "FINANCE_REOPEN", "cash_book", book.id, { period }, tx);
  });
  return financeReports(user);
}

// ───────────── Export Excel ─────────────

const RUPIAH = '"Rp" #,##0;[Red]-"Rp" #,##0';

export async function exportReport(user: AuthUser, from: string, to: string) {
  const book = await bookOf(user);
  if (addMonths(from, 23) < to) throw new ApiError(422, "RANGE_TOO_LONG", "Rentang export maksimal 24 bulan.");
  const [{ months }, rw] = await Promise.all([buildMonths(book), currentRw()]);
  const transactions = await prisma.transaction.findMany({
    where: { bookId: book.id, deletedAt: null, date: { gte: periodBounds(from).gte, lt: periodBounds(to).lt } },
    include: { createdBy: { select: { name: true } } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = rw.name;
  wb.created = new Date();
  const title = `Laporan Kas ${rw.name} · ${periodLabel(from)} – ${periodLabel(to)}`;

  const summary = wb.addWorksheet("Ringkasan");
  summary.addRow([title]).font = { bold: true, size: 13 };
  summary.addRow([]);
  const head = summary.addRow(["Bulan", "Saldo awal", "Pemasukan", "Pengeluaran", "Saldo akhir", "Status"]);
  head.font = { bold: true };
  for (const m of months.filter((x) => x.period >= from && x.period <= to)) {
    summary.addRow([periodLabel(m.period), m.opening, m.income, m.expense, m.closing, m.closed ? "Ditutup" : "Terbuka"]);
  }
  summary.columns = [{ width: 14 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 12 }];
  for (const c of [2, 3, 4, 5]) summary.getColumn(c).numFmt = RUPIAH;

  const sheet = wb.addWorksheet("Transaksi");
  sheet.addRow([title]).font = { bold: true, size: 13 };
  sheet.addRow([]);
  sheet.addRow(["Tanggal", "Keterangan", "Sumber", "Pemasukan", "Pengeluaran", "Dicatat oleh", "Bukti"]).font = { bold: true };
  for (const t of transactions) {
    sheet.addRow([
      t.date,
      t.description,
      t.source === "DEPOSIT" ? "Setoran RT" : "Manual",
      t.type === "IN" ? t.amount : null,
      t.type === "OUT" ? t.amount : null,
      t.createdBy.name,
      t.proofKey ? "Ada" : t.source === "DEPOSIT" ? "Lihat setoran" : "Tidak ada",
    ]);
  }
  const total = sheet.addRow(["", "Total", "", transactions.filter((t) => t.type === "IN").reduce((s, t) => s + t.amount, 0), transactions.filter((t) => t.type === "OUT").reduce((s, t) => s + t.amount, 0)]);
  total.font = { bold: true };
  sheet.columns = [{ width: 12 }, { width: 48 }, { width: 12 }, { width: 16 }, { width: 16 }, { width: 22 }, { width: 10 }];
  sheet.getColumn(1).numFmt = "dd/mm/yyyy";
  for (const c of [4, 5]) sheet.getColumn(c).numFmt = RUPIAH;

  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  return { buffer, name: `Laporan Kas RW ${from}${from === to ? "" : ` sd ${to}`}` };
}
