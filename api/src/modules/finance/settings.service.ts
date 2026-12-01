import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import type { AuthUser } from "@/lib/rbac";
import { bookOf, lastClosedPeriod } from "./finance.common";
import type { updateSettingSchema } from "./finance.schema";
import { periodBounds } from "./period";

// Pengaturan kas RW: awal pembukuan, saldo awal, dan rekening tujuan setoran RT.

export async function getSettings(user: AuthUser) {
  const book = await bookOf(user);
  const closed = await lastClosedPeriod(book.id);
  return {
    billingStart: book.billingStart,
    openingBalance: book.openingBalance,
    bankName: book.bankName,
    accountNumber: book.accountNumber,
    accountName: book.accountName,
    paymentNote: book.paymentNote,
    // Awal pembukuan & saldo awal dikunci setelah ada bulan yang ditutup.
    canEditStart: closed === null,
    updatedAt: book.updatedAt,
  };
}

export async function updateSettings(user: AuthUser, input: z.output<typeof updateSettingSchema>, actor: Actor) {
  const book = await bookOf(user);
  const changesStart = input.billingStart !== undefined && input.billingStart !== book.billingStart;
  const changesOpening = input.openingBalance !== undefined && input.openingBalance !== book.openingBalance;
  if ((changesStart || changesOpening) && (await lastClosedPeriod(book.id))) {
    throw new ApiError(422, "BOOKS_CLOSED", "Awal pembukuan dan saldo awal tidak bisa diubah setelah ada bulan yang ditutup.");
  }
  if (changesStart) {
    // Transaksi kas tidak boleh tertinggal sebelum awal pembukuan.
    const earlier = await prisma.transaction.count({ where: { bookId: book.id, deletedAt: null, date: { lt: periodBounds(input.billingStart!).gte } } });
    if (earlier) throw new ApiError(422, "TRANSACTIONS_BEFORE_START", "Ada transaksi kas sebelum bulan tersebut. Pilih bulan yang lebih awal.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.cashBook.update({
      where: { id: book.id },
      data: {
        ...(input.billingStart !== undefined && { billingStart: input.billingStart }),
        ...(input.openingBalance !== undefined && { openingBalance: input.openingBalance }),
        ...(input.bankName !== undefined && { bankName: input.bankName }),
        ...(input.accountNumber !== undefined && { accountNumber: input.accountNumber }),
        ...(input.accountName !== undefined && { accountName: input.accountName }),
        ...(input.paymentNote !== undefined && { paymentNote: input.paymentNote }),
      },
    });
    await audit(
      actor,
      "FINANCE_SETTING_UPDATE",
      "cash_book",
      book.id,
      {
        before: {
          billingStart: book.billingStart,
          openingBalance: book.openingBalance,
          bankName: book.bankName,
          accountNumber: book.accountNumber,
          accountName: book.accountName,
        },
        after: input,
      },
      tx,
    );
  });
  return getSettings(user);
}
