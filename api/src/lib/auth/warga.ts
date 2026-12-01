import type { NextRequest } from "next/server";
import { prisma } from "../prisma";
import { ApiError, errors } from "../errors";
import { randomToken, sha256 } from "../crypto";
import { requestMeta } from "../request";
import type { Actor } from "../audit";
import { REFRESH_TOKEN_TTL_SECONDS, bearerToken, signAccessToken, verifyAccessToken } from "./tokens";

// Sesi akun warga (aplikasi mobile). Berbeda dari pengurus:
// - token ber-audience "warga" (tidak berlaku di endpoint pengurus, dan sebaliknya);
// - refresh token dikirim di body (aplikasi mobile menyimpannya di secure storage), bukan cookie.

export type AuthWarga = {
  accountId: string;
  sessionId: string;
  householdId: string;
  rtId: string;
  mustChangePassword: boolean;
  /** PENDING = daftar dari aplikasi & belum disetujui RT: hanya profil, kelengkapan data & notifikasi yang bisa dipakai. */
  approval: "PENDING" | "APPROVED";
  /**
   * PENDING yang tertaut ke data KK input pengurus (cocok lewat NIK). Pendaftar belum terbukti pemilik KK itu,
   * jadi data KK, foto KTP, dan notifikasi KK tertutup sampai RT menyetujui.
   */
  householdLocked: boolean;
};

export async function createWargaSession(req: NextRequest, accountId: string) {
  const refreshToken = randomToken();
  const { ip, userAgent } = requestMeta(req);
  const session = await prisma.wargaSession.create({
    data: {
      accountId,
      refreshTokenHash: sha256(refreshToken),
      ip,
      userAgent,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
    },
  });
  const accessToken = await signAccessToken({ sub: accountId, sid: session.id }, "warga");
  return { session, accessToken, refreshToken };
}

/** Tukar refresh token lama dengan pasangan token baru (rotasi; token lama langsung tidak berlaku). */
export async function rotateWargaSession(req: NextRequest, refreshToken: string) {
  const hash = sha256(refreshToken);
  const session = await prisma.wargaSession.findUnique({ where: { refreshTokenHash: hash } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    const reused = await prisma.wargaSession.findFirst({ where: { previousRefreshTokenHash: hash } });
    if (reused && !reused.revokedAt) {
      await prisma.wargaSession.update({ where: { id: reused.id }, data: { revokedAt: new Date() } });
    }
    throw errors.unauthorized("Sesi berakhir, silakan login ulang.");
  }
  await loadAuthWarga(session.accountId, session.id); // tolak bila akun sudah nonaktif / pindah

  const next = randomToken();
  const { ip, userAgent } = requestMeta(req);
  const { count } = await prisma.wargaSession.updateMany({
    where: { id: session.id, refreshTokenHash: hash, revokedAt: null },
    data: {
      previousRefreshTokenHash: hash,
      refreshTokenHash: sha256(next),
      lastUsedAt: new Date(),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
      ip,
      userAgent,
    },
  });
  if (count !== 1) throw errors.unauthorized("Sesi berakhir, silakan login ulang.");
  const accessToken = await signAccessToken({ sub: session.accountId, sid: session.id }, "warga");
  return { accessToken, refreshToken: next };
}

export async function revokeWargaSession(refreshToken: string) {
  const session = await prisma.wargaSession.findUnique({ where: { refreshTokenHash: sha256(refreshToken) } });
  if (session && !session.revokedAt) {
    await prisma.wargaSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  }
  return session;
}

/**
 * Guard endpoint warga.
 *  • Selama password awal belum diganti, hanya endpoint dengan `allowPendingPasswordChange` (profil & ganti password).
 *  • Selama pendaftaran dari aplikasi belum disetujui RT, hanya endpoint dengan `allowUnverified`
 *    (profil, lengkapi data keluarga, beranda, notifikasi, perangkat).
 *  • `householdData`: endpoint yang membuka/mengubah data KK — ditolak selama `householdLocked`.
 */
export async function requireWarga(
  req: NextRequest,
  opts: { allowPendingPasswordChange?: boolean; allowUnverified?: boolean; householdData?: boolean } = {},
): Promise<AuthWarga> {
  const token = bearerToken(req.headers.get("authorization"));
  if (!token) throw errors.unauthorized();

  const claims = await verifyAccessToken(token, "warga");
  if (!claims) throw errors.unauthorized("Token tidak valid atau kedaluwarsa.");

  const warga = await loadAuthWarga(claims.sub, claims.sid);
  if (warga.mustChangePassword && !opts.allowPendingPasswordChange) {
    throw new ApiError(403, "PASSWORD_CHANGE_REQUIRED", "Silakan ganti password awal Anda terlebih dahulu.");
  }
  if (warga.approval !== "APPROVED" && !opts.allowUnverified && !opts.allowPendingPasswordChange) {
    throw new ApiError(403, "VERIFICATION_PENDING", "Pendaftaran Anda menunggu persetujuan pengurus RT. Lengkapi data keluarga sambil menunggu.");
  }
  if (warga.householdLocked && opts.householdData) {
    throw new ApiError(403, "VERIFICATION_PENDING", "Data KK ini sudah tercatat di pengurus RT. Data bisa dilihat & dilengkapi setelah pendaftaran disetujui RT.");
  }
  return warga;
}

async function loadAuthWarga(accountId: string, sessionId: string): Promise<AuthWarga> {
  const session = await prisma.wargaSession.findUnique({
    where: { id: sessionId },
    include: { account: { include: { household: true } } },
  });
  const account = session?.account;
  const household = account?.household;
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt < new Date() ||
    session.accountId !== accountId ||
    !account?.active ||
    account.approval === "REJECTED" ||
    !household ||
    household.deletedAt ||
    household.status !== "ACTIVE"
  ) {
    throw errors.unauthorized("Sesi berakhir, silakan login ulang.");
  }
  return {
    accountId: account.id,
    sessionId: session.id,
    householdId: household.id,
    rtId: household.rtId,
    mustChangePassword: account.mustChangePassword,
    approval: account.approval === "APPROVED" ? "APPROVED" : "PENDING",
    householdLocked: account.approval !== "APPROVED" && household.registeredVia === "STAFF",
  };
}

export function wargaActorFrom(req: NextRequest, warga: Pick<AuthWarga, "accountId"> | null): Actor {
  return { id: null, ...requestMeta(req), ...(warga && { wargaAccountId: warga.accountId }) };
}
