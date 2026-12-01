import type { SignatureSource } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { buildMe } from "@/lib/me";
import { isRwFull, type AuthUser } from "@/lib/rbac";
import { trimPngToInk } from "@/lib/png-trim";
import { getPrivateFile, putPrivateFile } from "@/lib/storage";
import { toDuplicateError } from "@/modules/users/user.shared";
import type { UpdateProfileInput } from "./account.schema";

// Setting → Akun & keamanan dan Setting → Tanda tangan, untuk akun pengurus yang sedang login.

// ───────────── Profil ─────────────

export async function updateProfile(user: AuthUser, input: UpdateProfileInput, actor: Actor) {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: input });
      await audit(actor, "PROFILE_UPDATE", "user", user.id, { fields: Object.keys(input) }, tx);
    });
  } catch (err) {
    throw toDuplicateError(err);
  }
  return buildMe(user);
}

// ───────────── Password ─────────────

/** Ganti password sendiri. Sesi lain dicabut; sesi yang sedang dipakai tetap berlaku. */
export async function changeOwnPassword(user: AuthUser, currentPassword: string, newPassword: string, actor: Actor) {
  const account = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(account.passwordHash, currentPassword))) {
    throw new ApiError(422, "WRONG_PASSWORD", "Password lama salah.");
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: false, passwordChangedAt: new Date() },
    });
    await tx.session.updateMany({
      where: { userId: user.id, revokedAt: null, id: { not: user.sessionId } },
      data: { revokedAt: new Date() },
    });
    await audit(actor, "PASSWORD_CHANGE", "user", user.id, undefined, tx);
  });
}

// ───────────── Sesi aktif ─────────────

export async function listSessions(user: AuthUser) {
  const sessions = await prisma.session.findMany({
    where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastUsedAt: "desc" },
    select: { id: true, userAgent: true, ip: true, createdAt: true, lastUsedAt: true, expiresAt: true },
  });
  return { data: sessions.map((s) => ({ ...s, current: s.id === user.sessionId })) };
}

/** Keluarkan satu sesi milik sendiri (termasuk sesi saat ini = logout). */
export async function revokeSession(user: AuthUser, sessionId: string, actor: Actor) {
  const { count } = await prisma.session.updateMany({
    where: { id: sessionId, userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count === 0) throw errors.notFound("Sesi tidak ditemukan.");
  await audit(actor, "SESSION_REVOKE", "session", sessionId);
}

/** Keluar dari semua perangkat lain. */
export async function revokeOtherSessions(user: AuthUser, actor: Actor) {
  const { count } = await prisma.session.updateMany({
    where: { userId: user.id, revokedAt: null, id: { not: user.sessionId } },
    data: { revokedAt: new Date() },
  });
  await audit(actor, "SESSION_REVOKE_OTHERS", "user", user.id, { count });
  return { revoked: count };
}

// ───────────── Tanda tangan ─────────────

const activeSignatureWhere = (userId: string) => ({ userId, active: true });

export async function getSignature(user: AuthUser) {
  const sig = await prisma.signature.findFirst({
    where: activeSignatureWhere(user.id),
    orderBy: { createdAt: "desc" },
    select: { id: true, source: true, createdAt: true },
  });
  return { hasSignature: Boolean(sig), signature: sig };
}

export async function readSignatureImage(user: AuthUser) {
  const sig = await prisma.signature.findFirst({ where: activeSignatureWhere(user.id), orderBy: { createdAt: "desc" } });
  if (!sig) throw errors.notFound("Tanda tangan belum disimpan.");
  return getPrivateFile(sig.imageKey);
}

/**
 * Simpan tanda tangan baru dan nonaktifkan yang lama. File lama TIDAK dihapus:
 * surat yang sudah ditandatangani tetap merujuk tanda tangan yang berlaku saat itu.
 */
export async function setSignature(user: AuthUser, image: Buffer, source: SignatureSource, actor: Actor) {
  // Trim ruang transparan kanvas agar penempatan di surat mengikuti tinta, bukan pad penuh.
  const imageKey = await putPrivateFile("signature", trimPngToInk(image));
  const sig = await prisma.$transaction(async (tx) => {
    await tx.signature.updateMany({ where: activeSignatureWhere(user.id), data: { active: false } });
    const created = await tx.signature.create({
      data: { userId: user.id, imageKey, source, active: true },
      select: { id: true, source: true, createdAt: true },
    });
    await audit(actor, "SIGNATURE_SET", "signature", created.id, { source }, tx);
    return created;
  });
  return { hasSignature: true, signature: sig };
}

/** Hapus tanda tangan aktif (dinonaktifkan; berkas tetap disimpan untuk surat lama). */
export async function removeSignature(user: AuthUser, actor: Actor) {
  const { count } = await prisma.signature.updateMany({ where: activeSignatureWhere(user.id), data: { active: false } });
  if (count === 0) throw errors.notFound("Tanda tangan belum disimpan.");
  await audit(actor, "SIGNATURE_REMOVE", "user", user.id);
}

// ───────────── Log aktivitas ─────────────

/** Aksi pengurus terbaru (siapa, apa, kapan). Ketua/Admin RW melihat semua pengurus; lainnya hanya aktivitas sendiri. */
export async function listActivity(user: AuthUser, page: number, pageSize: number) {
  const where = isRwFull(user) ? { actorId: { not: null } } : { actorId: user.id };
  const [rows, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: { at: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        action: true,
        entity: true,
        at: true,
        actor: { select: { id: true, name: true, role: true, position: true, title: true, rt: { select: { code: true } } } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);
  return { data: rows, meta: { page, pageSize, total, all: isRwFull(user) } };
}
