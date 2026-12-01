import type { Position } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { permissionLimit } from "@/lib/auth/current-user";
import {
  assertCanManageRtTeam,
  DEFAULT_PERMISSIONS,
  isRwFull,
  MATRIX_POSITIONS,
  PERMISSION_KEYS,
  PERMISSION_LABELS,
  rtScope,
  type AuthUser,
  type PermissionKey,
} from "@/lib/rbac";
import type { UpdatePermissionsInput } from "./rt.schema";

const OFFICER_POSITIONS: Position[] = ["KETUA", "SEKRETARIS", "BENDAHARA"];

type Row = Record<PermissionKey, boolean>;

/** Daftar RT beserta pengurus aktifnya. Admin RT hanya melihat RT-nya sendiri. */
export async function listRts(user: AuthUser) {
  const scope = rtScope(user);
  const rts = await prisma.rt.findMany({
    where: { deletedAt: null, ...(scope.rtId && { id: scope.rtId }) },
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
      users: {
        where: { role: "RT_ADMIN", active: true, deletedAt: null },
        select: { id: true, name: true, position: true },
      },
      _count: { select: { households: { where: { deletedAt: null } } } },
    },
  });

  return rts.map(({ users, _count, ...rt }) => ({
    ...rt,
    householdCount: _count.households,
    officers: Object.fromEntries(
      OFFICER_POSITIONS.map((p) => {
        const holder = users.find((u) => u.position === p);
        return [p, holder ? { id: holder.id, name: holder.name } : null];
      }),
    ) as Record<"KETUA" | "SEKRETARIS" | "BENDAHARA", { id: string; name: string } | null>,
    staffCount: users.filter((u) => u.position === "STAF").length,
  }));
}

/**
 * Hak akses satu RT:
 *  • `limit` — batas dari Admin RW (Ketua RT otomatis mendapat semua izin di dalamnya).
 *  • `matrix` — izin jabatan Sekretaris & Bendahara (yang tersimpan; efektifnya = matrix ∩ limit).
 */
export async function getPermissions(user: AuthUser, rtId: string) {
  await assertRtExists(rtId);
  assertCanManageRtTeam(user, rtId);
  const [rows, limitSet] = await Promise.all([prisma.rtPermission.findMany({ where: { rtId } }), permissionLimit(rtId)]);

  const limit = Object.fromEntries(PERMISSION_KEYS.map((k) => [k, limitSet.has(k)])) as Row;
  const matrix = Object.fromEntries(
    MATRIX_POSITIONS.map((position) => [
      position,
      Object.fromEntries(
        PERMISSION_KEYS.map((key) => {
          const row = rows.find((r) => r.position === position && r.permissionKey === key);
          return [key, row ? row.allowed : DEFAULT_PERMISSIONS[position].includes(key)];
        }),
      ),
    ]),
  ) as Record<(typeof MATRIX_POSITIONS)[number], Row>;

  return {
    rtId,
    limit,
    matrix: { KETUA: limit, ...matrix },
    permissions: PERMISSION_KEYS.map((key) => ({ key, label: PERMISSION_LABELS[key] })),
    canEditLimit: isRwFull(user),
  };
}

export async function updatePermissions(user: AuthUser, rtId: string, input: UpdatePermissionsInput, actor: Actor) {
  await assertRtExists(rtId);
  assertCanManageRtTeam(user, rtId);
  if (input.limit && !isRwFull(user)) throw errors.forbidden("Batas izin RT hanya dapat diatur oleh Ketua RW.");

  // Batas setelah perubahan (bila Admin RW sekaligus mengubahnya).
  const limit = await permissionLimit(rtId);
  for (const [key, allowed] of Object.entries(input.limit ?? {})) {
    if (allowed) limit.add(key as PermissionKey);
    else limit.delete(key as PermissionKey);
  }

  const changes: { position: (typeof MATRIX_POSITIONS)[number]; key: PermissionKey; allowed: boolean }[] = [];
  for (const position of MATRIX_POSITIONS) {
    for (const [key, allowed] of Object.entries(input[position] ?? {})) {
      if (allowed && !limit.has(key as PermissionKey)) {
        throw new ApiError(422, "PERMISSION_NOT_ALLOWED", `Izin "${PERMISSION_LABELS[key as PermissionKey]}" tidak diizinkan Admin RW untuk RT ini.`);
      }
      changes.push({ position, key: key as PermissionKey, allowed: allowed as boolean });
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const [key, allowed] of Object.entries(input.limit ?? {})) {
      await tx.rtPermissionLimit.upsert({
        where: { rtId_permissionKey: { rtId, permissionKey: key } },
        update: { allowed: allowed as boolean },
        create: { rtId, permissionKey: key, allowed: allowed as boolean },
      });
    }
    for (const { position, key, allowed } of changes) {
      await tx.rtPermission.upsert({
        where: { rtId_position_permissionKey: { rtId, position, permissionKey: key } },
        update: { allowed },
        create: { rtId, position, permissionKey: key, allowed },
      });
    }
    // Izin dibaca ulang setiap request (lihat requireUser), jadi perubahan langsung berlaku tanpa logout.
    await audit(actor, "RT_PERMISSIONS_UPDATE", "rt", rtId, { limit: input.limit, changes }, tx);
  });

  return getPermissions(user, rtId);
}

async function assertRtExists(rtId: string) {
  const rt = await prisma.rt.findFirst({ where: { id: rtId, deletedAt: null }, select: { id: true } });
  if (!rt) throw errors.notFound("RT tidak ditemukan.");
}
