import type { NextRequest } from "next/server";
import { prisma } from "../prisma";
import { ApiError, errors } from "../errors";
import type { Position } from "@prisma/client";
import { assertRwRouteAccess, PERMISSION_KEYS, type AuthUser, type PermissionKey } from "../rbac";
import { bearerToken, verifyAccessToken } from "./tokens";

/**
 * Membaca `Authorization: Bearer <token>`, lalu memuat pengguna, sesi, dan izin jabatannya.
 * Sesi dicek setiap request agar "keluarkan sesi" di Setting langsung berlaku.
 * Selama password awal belum diganti, hanya endpoint dengan `allowPendingPasswordChange`
 * (profil & ganti password) yang bisa diakses. Sekretaris / Bendahara RW hanya bisa memanggil endpoint modulnya.
 */
export async function requireUser(
  req: NextRequest,
  opts: { allowPendingPasswordChange?: boolean } = {},
): Promise<AuthUser> {
  const token = bearerToken(req.headers.get("authorization"));
  if (!token) throw errors.unauthorized();

  const claims = await verifyAccessToken(token, "staff");
  if (!claims) throw errors.unauthorized("Token tidak valid atau kedaluwarsa.");

  const user = await loadAuthUser(claims.sub, claims.sid);
  if (user.mustChangePassword && !opts.allowPendingPasswordChange) {
    throw new ApiError(403, "PASSWORD_CHANGE_REQUIRED", "Silakan ganti password awal Anda terlebih dahulu.");
  }
  assertRwRouteAccess(user, req.method, req.nextUrl.pathname);
  return user;
}

export async function loadAuthUser(userId: string, sessionId: string): Promise<AuthUser> {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { user: true },
  });
  const user = session?.user;
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt < new Date() ||
    session.userId !== userId ||
    !user ||
    !user.active ||
    user.deletedAt
  ) {
    throw errors.unauthorized("Sesi berakhir, silakan login ulang.");
  }
  if (user.role === "RT_ADMIN" && !user.rtId) {
    throw errors.unauthorized("Akun pengurus RT tidak terhubung ke RT. Hubungi pengurus RW.");
  }

  const permissions = user.role === "RT_ADMIN" && user.rtId && user.position ? await effectivePermissions(user.id, user.rtId, user.position) : new Set<PermissionKey>();

  return {
    id: user.id,
    sessionId: session.id,
    name: user.name,
    role: user.role,
    rtId: user.rtId,
    position: user.position,
    title: user.title,
    permissions,
    mustChangePassword: user.mustChangePassword,
    householdId: user.householdId,
  };
}

/** Batas izin RT dari Admin RW. Kunci tanpa baris = diizinkan. */
export async function permissionLimit(rtId: string): Promise<Set<PermissionKey>> {
  const denied = await prisma.rtPermissionLimit.findMany({ where: { rtId, allowed: false }, select: { permissionKey: true } });
  const blocked = new Set(denied.map((d) => d.permissionKey));
  return new Set(PERMISSION_KEYS.filter((k) => !blocked.has(k)));
}

/** Izin efektif pengurus RT (lihat aturan di DEFAULT_PERMISSIONS). Dihitung ulang setiap request. */
export async function effectivePermissions(userId: string, rtId: string, position: Position): Promise<Set<PermissionKey>> {
  const limit = await permissionLimit(rtId);
  if (position === "KETUA") return limit;
  const granted =
    position === "STAF"
      ? await prisma.userPermission.findMany({ where: { userId }, select: { permissionKey: true } })
      : await prisma.rtPermission.findMany({ where: { rtId, position, allowed: true }, select: { permissionKey: true } });
  return new Set(granted.map((g) => g.permissionKey as PermissionKey).filter((k) => limit.has(k)));
}
