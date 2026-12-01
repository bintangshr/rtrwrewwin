import type { Position, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import { permissionLimit } from "@/lib/auth/current-user";
import { assertCanManageRtTeam, PERMISSION_LABELS, type AuthUser, type PermissionKey } from "@/lib/rbac";
import {
  deactivateSignatures,
  revokeAllSessions,
  softDeleteUser,
  toDuplicateError,
  userPublicSelect,
} from "@/modules/users/user.shared";
import type {
  CreateRtAdminInput,
  ListRtAdminsQuery,
  ReplaceRtAdminInput,
  UpdateRtAdminInput,
} from "./rt-admin.schema";

// Pengurus RT. Dikelola Admin RW (semua RT & jabatan) atau Ketua RT (RT-nya sendiri, kecuali jabatan Ketua).
// Aturan: paling banyak satu akun AKTIF per jabatan Ketua/Sekretaris/Bendahara per RT;
// Staf (jabatan bebas) boleh lebih dari satu, dengan izin per akun dalam batas izin RT dari Admin RW.

const MAX_ACTIVE_STAFF = 20;

const publicSelect = {
  ...userPublicSelect,
  title: true,
  rt: { select: { id: true, code: true } },
  userPermissions: { select: { permissionKey: true } },
} satisfies Prisma.UserSelect;

type Row = Prisma.UserGetPayload<{ select: typeof publicSelect }>;

function view({ userPermissions, ...u }: Row) {
  return { ...u, permissions: u.position === "STAF" ? userPermissions.map((p) => p.permissionKey as PermissionKey) : null };
}
export type RtAdmin = ReturnType<typeof view>;

const rtAdminWhere = { role: "RT_ADMIN", deletedAt: null } satisfies Prisma.UserWhereInput;

const POSITION_LABEL: Record<Position, string> = { KETUA: "Ketua", SEKRETARIS: "Sekretaris", BENDAHARA: "Bendahara", STAF: "Staf", KEAMANAN: "PIC Keamanan" };

export async function listRtAdmins(user: AuthUser, query: ListRtAdminsQuery) {
  // Ketua RT hanya melihat pengurus RT-nya sendiri.
  const rtId = user.role === "RW_ADMIN" ? query.rtId : user.rtId;
  assertCanManageRtTeam(user, rtId ?? user.rtId);
  const where: Prisma.UserWhereInput = {
    ...rtAdminWhere,
    ...(rtId && { rtId }),
    ...(query.position && { position: query.position }),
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
      // Enum PostgreSQL diurutkan sesuai deklarasi: KETUA → SEKRETARIS → BENDAHARA → STAF.
      orderBy: [{ rt: { code: "asc" } }, { position: "asc" }, { createdAt: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return { data: data.map(view), meta: { page: query.page, pageSize: query.pageSize, total } };
}

export async function getRtAdmin(user: AuthUser, id: string): Promise<RtAdmin> {
  const found = await prisma.user.findFirst({ where: { id, ...rtAdminWhere }, select: publicSelect });
  if (!found) throw errors.notFound("Admin RT tidak ditemukan.");
  assertCanManageRtTeam(user, found.rt?.id);
  return view(found);
}

export async function createRtAdmin(user: AuthUser, input: CreateRtAdminInput, actor: Actor): Promise<RtAdmin> {
  assertCanManageRtTeam(user, input.rtId, input.position);
  const { password, permissions, ...profile } = input;
  if (permissions) await assertWithinLimit(input.rtId, permissions);
  const passwordHash = await hashPassword(password);

  try {
    return await prisma.$transaction(
      async (tx) => {
        await assertRtExists(tx, input.rtId);
        if (input.position === "STAF") await assertStaffQuota(tx, input.rtId);
        else await assertPositionFree(tx, input.rtId, input.position);

        const created = await tx.user.create({
          data: {
            ...profile,
            role: "RT_ADMIN",
            passwordHash,
            mustChangePassword: true,
            ...(permissions?.length ? { userPermissions: { create: [...new Set(permissions)].map((permissionKey) => ({ permissionKey })) } } : {}),
          },
          select: publicSelect,
        });
        await audit(
          actor,
          "RT_ADMIN_CREATE",
          "user",
          created.id,
          { username: created.username, rtId: input.rtId, position: input.position, title: input.title, permissions },
          tx,
        );
        return view(created);
      },
      { isolationLevel: "Serializable" },
    );
  } catch (err) {
    throw toDuplicateError(err);
  }
}

export async function updateRtAdmin(user: AuthUser, id: string, input: UpdateRtAdminInput, actor: Actor): Promise<RtAdmin> {
  const { permissions, ...fields } = input;
  try {
    return await prisma.$transaction(
      async (tx) => {
        const current = await findRtAdminOrThrow(tx, id);
        assertCanManageRtTeam(user, current.rtId, current.position);
        if ((input.title !== undefined || permissions !== undefined) && current.position !== "STAF") {
          throw new ApiError(422, "NOT_STAFF", "Nama jabatan & izin per akun hanya untuk staf.");
        }
        if (permissions) await assertWithinLimit(current.rtId!, permissions);

        // Mengaktifkan kembali hanya boleh bila jabatannya belum diisi akun lain (staf: kuota belum penuh).
        if (input.active === true && !current.active) {
          if (current.position === "STAF") await assertStaffQuota(tx, current.rtId!);
          else await assertPositionFree(tx, current.rtId!, current.position!, id);
        }

        await tx.user.update({ where: { id }, data: fields });
        if (permissions) {
          await tx.userPermission.deleteMany({ where: { userId: id } });
          if (permissions.length) await tx.userPermission.createMany({ data: [...new Set(permissions)].map((permissionKey) => ({ userId: id, permissionKey })) });
        }
        if (input.active === false) await revokeAllSessions(tx, id);

        await audit(actor, "RT_ADMIN_UPDATE", "user", id, { fields: Object.keys(input), permissions }, tx);
        return view(await tx.user.findUniqueOrThrow({ where: { id }, select: publicSelect }));
      },
      { isolationLevel: "Serializable" },
    );
  } catch (err) {
    throw toDuplicateError(err);
  }
}

export async function deleteRtAdmin(user: AuthUser, id: string, actor: Actor): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const current = await findRtAdminOrThrow(tx, id);
    assertCanManageRtTeam(user, current.rtId, current.position);
    await softDeleteUser(tx, current);
    await audit(
      actor,
      "RT_ADMIN_DELETE",
      "user",
      id,
      { username: current.username, phone: current.phone, rtId: current.rtId, position: current.position, title: current.title },
      tx,
    );
  });
}

export async function setRtAdminPassword(user: AuthUser, id: string, password: string, actor: Actor): Promise<void> {
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    const current = await findRtAdminOrThrow(tx, id);
    assertCanManageRtTeam(user, current.rtId, current.position);
    await tx.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true } });
    await revokeAllSessions(tx, id);
    await audit(actor, "RT_ADMIN_PASSWORD_SET", "user", id, undefined, tx);
  });
}

/**
 * Ganti pengurus: akun lama dinonaktifkan (sesi dicabut, TTD tidak dipakai untuk surat baru),
 * akun baru dibuat di RT & jabatan yang sama (staf: nama jabatan & izinnya ikut). Akun lama tetap tersimpan untuk riwayat.
 */
export async function replaceRtAdmin(user: AuthUser, id: string, input: ReplaceRtAdminInput, actor: Actor) {
  const { password, ...profile } = input;
  const passwordHash = await hashPassword(password);

  try {
    return await prisma.$transaction(
      async (tx) => {
        const old = await tx.user.findFirst({ where: { id, ...rtAdminWhere }, include: { userPermissions: true } });
        if (!old) throw errors.notFound("Admin RT tidak ditemukan.");
        assertCanManageRtTeam(user, old.rtId, old.position);
        if (!old.active) {
          throw new ApiError(422, "ALREADY_INACTIVE", "Akun ini sudah nonaktif. Buat akun baru untuk jabatan ini.");
        }

        await tx.user.update({ where: { id }, data: { active: false } });
        await revokeAllSessions(tx, id);
        await deactivateSignatures(tx, id);

        const created = await tx.user.create({
          data: {
            ...profile,
            role: "RT_ADMIN",
            rtId: old.rtId,
            position: old.position,
            title: old.title,
            passwordHash,
            mustChangePassword: true,
            ...(old.userPermissions.length ? { userPermissions: { create: old.userPermissions.map((p) => ({ permissionKey: p.permissionKey })) } } : {}),
          },
          select: publicSelect,
        });

        await audit(actor, "RT_ADMIN_REPLACE", "user", created.id, { replacedUserId: id, rtId: old.rtId, position: old.position, title: old.title }, tx);
        return { replaced: { id: old.id, name: old.name, username: old.username }, current: view(created) };
      },
      { isolationLevel: "Serializable" },
    );
  } catch (err) {
    throw toDuplicateError(err);
  }
}

// ───────────── Helper ─────────────

type Tx = Prisma.TransactionClient;

async function findRtAdminOrThrow(tx: Tx, id: string) {
  const found = await tx.user.findFirst({ where: { id, ...rtAdminWhere } });
  if (!found) throw errors.notFound("Admin RT tidak ditemukan.");
  return found;
}

async function assertRtExists(tx: Tx, rtId: string) {
  const rt = await tx.rt.findFirst({ where: { id: rtId, deletedAt: null }, select: { id: true } });
  if (!rt) throw new ApiError(422, "RT_NOT_FOUND", "RT tidak ditemukan.");
}

/** Izin staf tidak boleh melebihi batas izin RT dari Admin RW. */
async function assertWithinLimit(rtId: string, permissions: PermissionKey[]) {
  const limit = await permissionLimit(rtId);
  const blocked = permissions.find((p) => !limit.has(p));
  if (blocked) throw new ApiError(422, "PERMISSION_NOT_ALLOWED", `Izin "${PERMISSION_LABELS[blocked]}" tidak diizinkan Admin RW untuk RT ini.`);
}

async function assertStaffQuota(tx: Tx, rtId: string) {
  const count = await tx.user.count({ where: { ...rtAdminWhere, rtId, position: "STAF", active: true } });
  if (count >= MAX_ACTIVE_STAFF) throw new ApiError(422, "STAFF_LIMIT", `Maksimal ${MAX_ACTIVE_STAFF} staf aktif per RT.`);
}

async function assertPositionFree(tx: Tx, rtId: string, position: Position, excludeId?: string) {
  const holder = await tx.user.findFirst({
    where: { ...rtAdminWhere, rtId, position, active: true, ...(excludeId && { id: { not: excludeId } }) },
    select: { id: true, name: true, rt: { select: { code: true } } },
  });
  if (holder) {
    throw new ApiError(
      409,
      "POSITION_TAKEN",
      `${POSITION_LABEL[position]} ${holder.rt?.code} sudah diisi oleh ${holder.name}. Gunakan "Ganti pengurus".`,
      { holderId: holder.id },
    );
  }
}
