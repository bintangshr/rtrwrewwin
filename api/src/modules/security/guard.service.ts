import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import { revokeAllSessions, softDeleteUser, toDuplicateError, userPublicSelect } from "@/modules/users/user.shared";
import type { CreateGuardInput, ListGuardsQuery, UpdateGuardInput } from "./security.schema";

// Akun satpam: pekerja keamanan (bukan warga), dibuat Ketua RW / PIC Keamanan RW. Masuk lewat aplikasi pakai No. HP.

const guardWhere = { role: "SECURITY", deletedAt: null } satisfies Prisma.UserWhereInput;
export const guardSelect = { ...userPublicSelect, mustChangePassword: true } satisfies Prisma.UserSelect;
export type Guard = Prisma.UserGetPayload<{ select: typeof guardSelect }>;

/** Username bawaan dari No. HP (+6281234… → satpam.081234…); unik karena No. HP unik. */
const defaultUsername = (phone: string) => `satpam.${phone.replace(/^\+62/, "0")}`;

export async function listGuards(query: ListGuardsQuery) {
  const where: Prisma.UserWhereInput = {
    ...guardWhere,
    ...(query.active !== undefined && { active: query.active }),
    ...(query.q && {
      OR: [
        { name: { contains: query.q, mode: "insensitive" } },
        { username: { contains: query.q.toLowerCase() } },
        { phone: { contains: query.q } },
      ],
    }),
  };
  const [data, total] = await prisma.$transaction([
    prisma.user.findMany({ where, select: guardSelect, orderBy: [{ active: "desc" }, { name: "asc" }], skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    prisma.user.count({ where }),
  ]);
  return { data, meta: { page: query.page, pageSize: query.pageSize, total } };
}

export async function createGuard(input: CreateGuardInput, actor: Actor): Promise<Guard> {
  const { password, username, ...profile } = input;
  const passwordHash = await hashPassword(password);
  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        // Password awal dari PIC wajib diganti satpam saat login pertama.
        data: { ...profile, username: username ?? defaultUsername(profile.phone), role: "SECURITY", rtId: null, position: null, passwordHash, mustChangePassword: true },
        select: guardSelect,
      });
      await audit(actor, "GUARD_CREATE", "user", user.id, { username: user.username }, tx);
      return user;
    });
  } catch (err) {
    throw toDuplicateError(err);
  }
}

export async function updateGuard(id: string, input: UpdateGuardInput, actor: Actor): Promise<Guard> {
  try {
    return await prisma.$transaction(async (tx) => {
      const current = await tx.user.findFirst({ where: { id, ...guardWhere }, select: { id: true } });
      if (!current) throw errors.notFound("Satpam tidak ditemukan.");
      const user = await tx.user.update({ where: { id }, data: input, select: guardSelect });
      // Dinonaktifkan → keluar dari semua sesi (aplikasi berhenti menerima push).
      if (input.active === false) await revokeAllSessions(tx, id);
      await audit(actor, "GUARD_UPDATE", "user", id, { fields: Object.keys(input) }, tx);
      return user;
    });
  } catch (err) {
    throw toDuplicateError(err);
  }
}

/** Soft delete; jadwal jaga yang belum dimulai ikut dihapus, riwayat jaga tetap ada. */
export async function deleteGuard(id: string, actor: Actor): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const current = await tx.user.findFirst({ where: { id, ...guardWhere } });
    if (!current) throw errors.notFound("Satpam tidak ditemukan.");
    const upcoming = await tx.securityShift.deleteMany({ where: { guardId: id, startsAt: { gt: new Date() } } });
    await softDeleteUser(tx, current);
    await audit(actor, "GUARD_DELETE", "user", id, { username: current.username, phone: current.phone, upcomingShiftsRemoved: upcoming.count }, tx);
  });
}

/** PIC mengatur password baru (satpam lupa password); wajib diganti saat login berikutnya. */
export async function setGuardPassword(id: string, password: string, actor: Actor): Promise<void> {
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    const current = await tx.user.findFirst({ where: { id, ...guardWhere }, select: { id: true } });
    if (!current) throw errors.notFound("Satpam tidak ditemukan.");
    await tx.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true } });
    await revokeAllSessions(tx, id);
    await audit(actor, "GUARD_PASSWORD_SET", "user", id, undefined, tx);
  });
}

/** Satpam aktif untuk dipilih di jadwal (nama & No. HP saja). */
export async function assertActiveGuard(tx: Prisma.TransactionClient, id: string) {
  const guard = await tx.user.findFirst({ where: { id, ...guardWhere, active: true }, select: { id: true, name: true } });
  if (!guard) throw errors.notFound("Satpam tidak ditemukan atau sudah nonaktif.");
  return guard;
}
