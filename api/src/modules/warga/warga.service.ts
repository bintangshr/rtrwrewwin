import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";
import { ACCESS_TOKEN_TTL_SECONDS } from "@/lib/auth/tokens";
import { createWargaSession, wargaActorFrom, type AuthWarga } from "@/lib/auth/warga";
import { hit, reset } from "@/lib/rate-limit";
import { requestMeta } from "@/lib/request";
import { normalizePhone } from "@/lib/validation";
import { nikHash } from "@/lib/crypto";
import { findHouseholdForWarga, registerFromApp, toWargaHousehold } from "@/modules/households/household.service";
import type { RegisterInput } from "@/modules/households/household.schema";

const LOGIN_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

/** Login warga dengan No. HP atau NIK kepala keluarga + password. Pola keamanan sama dengan login pengurus. */
export async function wargaLogin(req: NextRequest, identifier: string, password: string) {
  // 16 digit = NIK (dicocokkan lewat hash); selain itu dianggap No. HP.
  const digits = identifier.replace(/[\s.-]/g, "");
  const byNik = /^\d{16}$/.test(digits);
  const key = byNik ? nikHash(digits) : normalizePhone(identifier);
  const limitKey = `warga-login:${requestMeta(req).ip}:${key}`;
  if (!hit(limitKey, LOGIN_LIMIT, LOGIN_WINDOW_MS)) throw errors.tooManyRequests();

  const household = await prisma.household.findFirst({
    where: {
      deletedAt: null,
      ...(byNik ? { nikHash: key } : { OR: [{ phone: key }, { account: { pendingPhone: key } }] }),
    },
    include: { account: true },
  });
  const account = household?.account;

  // Akun tak ditemukan tetap menjalankan verifikasi palsu agar waktu respons sama.
  const passwordOk = account ? await verifyPassword(account.passwordHash, password) : await verifyAgainstDummy(password);
  if (!household || !account || !passwordOk) {
    await audit(wargaActorFrom(req, account ? { accountId: account.id } : null), "WARGA_LOGIN_FAILED", "household", household?.id, byNik ? { via: "nik" } : { phone: key });
    throw errors.unauthorized("No. HP/NIK atau password salah.");
  }

  // Status ditolak/nonaktif/pindah hanya diberitahukan kepada pemilik password yang benar.
  if (account.approval === "REJECTED") {
    await audit(wargaActorFrom(req, { accountId: account.id }), "WARGA_LOGIN_BLOCKED", "household", household.id, { reason: "rejected" });
    const reason = (account.rejectReason ?? "-").replace(/[.!\s]+$/, "");
    throw new ApiError(403, "REGISTRATION_REJECTED", `Pendaftaran Anda ditolak pengurus RT: ${reason}. Silakan daftar ulang dengan data yang benar atau hubungi pengurus RT.`, {
      reason: account.rejectReason,
    });
  }
  if (!account.active || household.status !== "ACTIVE") {
    await audit(wargaActorFrom(req, { accountId: account.id }), "WARGA_LOGIN_BLOCKED", "household", household.id);
    throw new ApiError(403, "ACCOUNT_DISABLED", "Akun Anda dinonaktifkan. Hubungi pengurus RT.");
  }

  reset(limitKey);
  const { accessToken, refreshToken } = await createWargaSession(req, account.id);
  await prisma.wargaAccount.update({ where: { id: account.id }, data: { lastLoginAt: new Date() } });
  await audit(wargaActorFrom(req, { accountId: account.id }), "WARGA_LOGIN", "household", household.id);

  return {
    accessToken,
    refreshToken,
    tokenType: "Bearer",
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    mustChangePassword: account.mustChangePassword,
    /** PENDING = menunggu persetujuan RT (fitur selain profil & kelengkapan data terkunci). */
    approval: account.approval,
  };
}

/** Ganti password sendiri. Sesi lain dicabut; sesi yang sedang dipakai tetap berlaku. */
export async function changeWargaPassword(req: NextRequest, warga: AuthWarga, currentPassword: string, newPassword: string) {
  const account = await prisma.wargaAccount.findUniqueOrThrow({ where: { id: warga.accountId } });
  if (!(await verifyPassword(account.passwordHash, currentPassword))) {
    throw new ApiError(422, "WRONG_PASSWORD", "Password lama salah.");
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.wargaAccount.update({
      where: { id: account.id },
      data: { passwordHash, mustChangePassword: false, passwordChangedAt: new Date() },
    });
    await tx.wargaSession.updateMany({
      where: { accountId: account.id, revokedAt: null, id: { not: warga.sessionId } },
      data: { revokedAt: new Date() },
    });
    await audit(wargaActorFrom(req, warga), "WARGA_PASSWORD_CHANGE", "household", warga.householdId, undefined, tx);
  });
}

/** Profil warga: status akun + data KK sendiri (NIK tetap tersamar). `household` null selama `householdLocked`. */
export async function wargaProfile(warga: AuthWarga) {
  const household = warga.householdLocked ? null : toWargaHousehold(await findHouseholdForWarga(prisma, warga.householdId));
  return { mustChangePassword: warga.mustChangePassword, approval: warga.approval, householdLocked: warga.householdLocked, household };
}

/** Daftar dari aplikasi lalu langsung login. Password buatan warga sendiri (tidak wajib diganti); fitur terbuka setelah disetujui RT. */
export async function wargaRegister(req: NextRequest, input: RegisterInput) {
  const { accountId, householdId } = await registerFromApp(input, wargaActorFrom(req, null));
  const { accessToken, refreshToken } = await createWargaSession(req, accountId);
  await prisma.wargaAccount.update({ where: { id: accountId }, data: { lastLoginAt: new Date() } });
  await audit(wargaActorFrom(req, { accountId }), "WARGA_LOGIN", "household", householdId, { via: "register" });
  return { accessToken, refreshToken, tokenType: "Bearer", expiresIn: ACCESS_TOKEN_TTL_SECONDS, mustChangePassword: false, approval: "PENDING" as const };
}

/** Pilihan RT untuk formulir daftar (publik). */
export async function publicRtList() {
  const [rw, rts] = await Promise.all([
    prisma.rw.findFirst({ orderBy: { createdAt: "asc" }, select: { name: true, kelurahan: true, kecamatan: true, kota: true } }),
    prisma.rt.findMany({ where: { deletedAt: null }, orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
  ]);
  return { rw, data: rts };
}
