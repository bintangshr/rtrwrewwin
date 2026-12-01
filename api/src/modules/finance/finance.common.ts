import type { CashBook, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { cleanImage, detectImageType, PHOTO_RULES } from "@/lib/image";
import { putPrivateFile } from "@/lib/storage";
import type { UploadedFile } from "@/lib/upload";
import { rwLevel, type AuthUser } from "@/lib/rbac";
import { currentPeriod } from "./period";

// Bagian bersama modul Keuangan: kas RW & setoran dikelola Admin RW; pengurus RT dengan izin "Bayar tagihan RW"
// melihat tagihan RT-nya dan mengirim bukti setoran.

export type Db = Prisma.TransactionClient | typeof prisma;

export const MAX_PROOF_BYTES = PHOTO_RULES.maxBytes;

// ───────────── Buku kas & hak akses ─────────────

/** Keuangan RW dikelola Ketua RW atau Bendahara RW. */
export function assertFinance(user: AuthUser) {
  const level = rwLevel(user);
  if (level !== "FULL" && level !== "BENDAHARA") throw errors.forbidden("Keuangan hanya dapat diakses Ketua atau Bendahara RW.");
}

/** Void setoran & buka buku: hanya Ketua RW (pemisahan tugas dari Bendahara). */
export function assertRwFullFinance(user: AuthUser) {
  if (rwLevel(user) !== "FULL") throw errors.forbidden("Hanya Ketua RW yang dapat membatalkan setoran atau membuka buku yang sudah ditutup.");
}

/** Pengurus RT dengan izin "Bayar tagihan RW"; mengembalikan id RT-nya. */
export function assertRtBilling(user: AuthUser): string {
  if (user.role !== "RT_ADMIN" || !user.rtId) throw errors.forbidden("Tagihan dari RW hanya untuk pengurus RT.");
  if (!user.permissions.has("billing.pay_rt")) throw errors.forbidden("Anda tidak memiliki izin untuk membayar tagihan RW.");
  return user.rtId;
}

/** Buku kas RW (satu baris); dibuat otomatis (awal pembukuan = bulan ini) saat pertama dibutuhkan. */
export async function rwBook(db: Db = prisma): Promise<CashBook> {
  const found = await db.cashBook.findFirst({ orderBy: { createdAt: "asc" } });
  if (found) return found;
  try {
    return await db.cashBook.create({ data: { billingStart: currentPeriod() } });
  } catch {
    const again = await db.cashBook.findFirst({ orderBy: { createdAt: "asc" } });
    if (again) return again;
    throw new Error("Buku kas RW gagal dibuat.");
  }
}

export async function bookOf(user: AuthUser, db: Db = prisma): Promise<CashBook> {
  assertFinance(user);
  return rwBook(db);
}

// ───────────── Tutup buku ─────────────

/** Periode terakhir yang sudah ditutup (atau null). Bulan ≤ periode ini terkunci. */
export async function lastClosedPeriod(bookId: string, db: Db = prisma) {
  const r = await db.financeReport.findFirst({ where: { bookId }, orderBy: { period: "desc" }, select: { period: true } });
  return r?.period ?? null;
}

export async function assertPeriodOpen(bookId: string, period: string, db: Db = prisma) {
  const closed = await lastClosedPeriod(bookId, db);
  if (closed && period <= closed) throw new ApiError(422, "PERIOD_CLOSED", `Buku bulan ${period} sudah ditutup; transaksinya tidak bisa diubah.`);
}

// ───────────── Bukti setoran / transaksi ─────────────

/** Bukti: JPG/PNG (metadata dibuang) atau PDF; jenis dicek dari isi file. */
export async function storeProof(file: UploadedFile): Promise<{ key: string; type: string }> {
  if (file.buffer.subarray(0, 5).toString("latin1") === "%PDF-") {
    return { key: await putPrivateFile("finance", file.buffer), type: "application/pdf" };
  }
  if (!detectImageType(file.buffer)) throw new ApiError(422, "INVALID_PROOF", "Bukti harus berupa foto JPG/PNG atau PDF.");
  const img = cleanImage(file.buffer, PHOTO_RULES);
  return { key: await putPrivateFile("finance", img.buffer), type: img.type };
}

export const rupiah = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;
