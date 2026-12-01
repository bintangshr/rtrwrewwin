import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import {
  revokeAllSessions,
  softDeleteUser,
  toDuplicateError,
  userPublicSelect as publicSelect,
} from "@/modules/users/user.shared";
import type { CreateRwAdminInput, ListRwAdminsQuery, UpdateRwAdminInput } from "./rw-admin.schema";

export type RwAdmin = Prisma.UserGetPayload<{ select: typeof publicSelect }>;

const rwAdminWhere = { role: "RW_ADMIN", deletedAt: null } satisfies Prisma.UserWhereInput;
/** Akun RW berakses penuh: Ketua RW atau admin tanpa jabatan (Sekretaris & Bendahara dibatasi tugasnya). */
const fullAccessWhere = { OR: [{ position: null }, { position: "KETUA" }] } satisfies Prisma.UserWhereInput;

export async function listRwAdmins(query: ListRwAdminsQuery) {
  const where: Prisma.UserWhereInput = {
    ...rwAdminWhere,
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
    prisma.user.findMany({
      where,
      select: publicSelect,
      orderBy: { createdAt: "asc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return { data, meta: { page: query.page, pageSize: query.pageSize, total } };
}

export async function getRwAdmin(id: string): Promise<RwAdmin> {
  const user = await prisma.user.findFirst({ where: { id, ...rwAdminWhere }, select: publicSelect });
  if (!user) throw errors.notFound("Admin RW tidak ditemukan.");
  return user;
}

export async function createRwAdmin(input: CreateRwAdminInput, actor: Actor): Promise<RwAdmin> {
  const { password, ...profile } = input;
  const passwordHash = await hashPassword(password);

  try {
    return await prisma.$transaction(async (tx) => {
      if (profile.position === "KETUA") await assertSingleKetua(tx);
      const user = await tx.user.create({
        // Dibuat Admin RW → wajib ganti password; dibuat lewat CLI oleh pemilik akun sendiri → tidak.
        data: { ...profile, role: "RW_ADMIN", rtId: null, passwordHash, mustChangePassword: actor.id !== null },
        select: publicSelect,
      });
      await audit(actor, "RW_ADMIN_CREATE", "user", user.id, { username: user.username }, tx);
      return user;
    });
  } catch (err) {
    throw toDuplicateError(err);
  }
}

export async function updateRwAdmin(id: string, input: UpdateRwAdminInput, actor: Actor): Promise<RwAdmin> {
  if (id === actor.id && input.active === false) {
    throw new ApiError(422, "CANNOT_DEACTIVATE_SELF", "Anda tidak dapat menonaktifkan akun sendiri.");
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const current = await tx.user.findFirst({ where: { id, ...rwAdminWhere } });
        if (!current) throw errors.notFound("Admin RW tidak ditemukan.");

        const losesFullAccess = (input.active === false && current.active) || (input.position !== undefined && input.position !== null && input.position !== "KETUA");
        if (losesFullAccess && (current.position === null || current.position === "KETUA")) await assertNotLastActiveAdmin(tx, id);
        if (input.position === "KETUA" && current.position !== "KETUA") await assertSingleKetua(tx, id);

        const user = await tx.user.update({ where: { id }, data: input, select: publicSelect });

        // Akun dinonaktifkan → keluarkan dari semua sesi.
        if (input.active === false) await revokeAllSessions(tx, id);

        await audit(actor, "RW_ADMIN_UPDATE", "user", id, { fields: Object.keys(input) }, tx);
        return user;
      },
      { isolationLevel: "Serializable" },
    );
  } catch (err) {
    throw toDuplicateError(err);
  }
}

/** Soft delete — lihat softDeleteUser. */
export async function deleteRwAdmin(id: string, actor: Actor): Promise<void> {
  if (id === actor.id) throw new ApiError(422, "CANNOT_DELETE_SELF", "Anda tidak dapat menghapus akun sendiri.");

  await prisma.$transaction(
    async (tx) => {
      const current = await tx.user.findFirst({ where: { id, ...rwAdminWhere } });
      if (!current) throw errors.notFound("Admin RW tidak ditemukan.");
      if (current.active && (current.position === null || current.position === "KETUA")) await assertNotLastActiveAdmin(tx, id);

      await softDeleteUser(tx, current);
      await audit(actor, "RW_ADMIN_DELETE", "user", id, { username: current.username, phone: current.phone }, tx);
    },
    { isolationLevel: "Serializable" },
  );
}

/** Admin RW mengganti password akun lain (atau sendiri). Semua sesi akun itu dikeluarkan. */
export async function setRwAdminPassword(id: string, password: string, actor: Actor): Promise<void> {
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    const current = await tx.user.findFirst({ where: { id, ...rwAdminWhere }, select: { id: true } });
    if (!current) throw errors.notFound("Admin RW tidak ditemukan.");

    // Password yang diatur Admin RW untuk akun lain wajib diganti pemiliknya.
    await tx.user.update({ where: { id }, data: { passwordHash, mustChangePassword: id !== actor.id } });
    await revokeAllSessions(tx, id);
    await audit(actor, "RW_ADMIN_PASSWORD_SET", "user", id, undefined, tx);
  });
}

// ───────────── Helper ─────────────

/** Harus selalu ada minimal satu akun RW aktif berakses penuh (Ketua RW / admin), agar pengaturan tidak terkunci. */
async function assertNotLastActiveAdmin(tx: Prisma.TransactionClient, excludeId: string) {
  const others = await tx.user.count({ where: { ...rwAdminWhere, ...fullAccessWhere, active: true, id: { not: excludeId } } });
  if (others === 0) {
    throw new ApiError(422, "LAST_RW_ADMIN", "Harus ada minimal satu akun Ketua RW / admin berakses penuh yang aktif.");
  }
}

/** Hanya satu Ketua RW aktif (namanya dipakai di surat). */
async function assertSingleKetua(tx: Prisma.TransactionClient, excludeId?: string) {
  const ketua = await tx.user.findFirst({ where: { ...rwAdminWhere, position: "KETUA", active: true, ...(excludeId && { id: { not: excludeId } }) }, select: { name: true } });
  if (ketua) throw new ApiError(409, "KETUA_RW_EXISTS", `Ketua RW aktif saat ini: ${ketua.name}. Ubah jabatannya dulu sebelum menunjuk Ketua RW baru.`);
}
