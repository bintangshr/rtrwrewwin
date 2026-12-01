import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "../prisma";
import { randomToken, sha256 } from "../crypto";
import { cookieSecure, corsOrigins } from "../env";
import { errors } from "../errors";
import { requestMeta } from "../request";
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_SECONDS, signAccessToken } from "./tokens";

// Refresh token: 30 hari, dirotasi setiap dipakai. Dashboard menerimanya lewat cookie httpOnly;
// aplikasi mobile (/auth/mobile/*) lewat body. Yang disimpan di tabel sessions hanya hash-nya.

export const REFRESH_COOKIE = "rw08_refresh";
const COOKIE_PATH = "/api/v1/auth";

export async function createSession(req: NextRequest, userId: string, deviceName?: string | null) {
  const refreshToken = randomToken();
  const { ip, userAgent: ua } = requestMeta(req);
  const userAgent = deviceName ? `${deviceName} · ${ua ?? ""}`.slice(0, 500) : ua;
  const session = await prisma.session.create({
    data: {
      userId,
      refreshTokenHash: sha256(refreshToken),
      ip,
      userAgent,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
    },
  });
  const accessToken = await signAccessToken({ sub: userId, sid: session.id }, "staff");
  return { session, accessToken, refreshToken };
}

/** Tukar refresh token (dari cookie dashboard) dengan pasangan token baru. */
export async function rotateSession(req: NextRequest) {
  const current = req.cookies.get(REFRESH_COOKIE)?.value;
  if (!current) throw errors.unauthorized();
  return rotateSessionToken(req, current);
}

/** Rotasi refresh token; token lama yang dipakai ulang mencabut sesinya (deteksi pencurian). */
export async function rotateSessionToken(req: NextRequest, current: string) {

  const hash = sha256(current);
  const session = await prisma.session.findUnique({ where: { refreshTokenHash: hash } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    // Token lama yang sudah dirotasi = dicuri atau tab lain: cabut sesi itu.
    const reused = await prisma.session.findFirst({ where: { previousRefreshTokenHash: hash } });
    if (reused && !reused.revokedAt) {
      await prisma.session.update({ where: { id: reused.id }, data: { revokedAt: new Date() } });
    }
    throw errors.unauthorized("Sesi berakhir, silakan login ulang.");
  }

  const refreshToken = randomToken();
  const { ip, userAgent } = requestMeta(req);
  const { count } = await prisma.session.updateMany({
    where: { id: session.id, refreshTokenHash: hash, revokedAt: null },
    data: {
      previousRefreshTokenHash: hash,
      refreshTokenHash: sha256(refreshToken),
      lastUsedAt: new Date(),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
      ip,
      userAgent,
    },
  });
  if (count !== 1) throw errors.unauthorized("Sesi berakhir, silakan login ulang.");
  const accessToken = await signAccessToken({ sub: session.userId, sid: session.id }, "staff");
  return { session, accessToken, refreshToken };
}

export async function revokeSessionFromCookie(req: NextRequest) {
  const current = req.cookies.get(REFRESH_COOKIE)?.value;
  return current ? revokeSessionToken(current) : null;
}

export async function revokeSessionToken(current: string) {
  const session = await prisma.session.findUnique({ where: { refreshTokenHash: sha256(current) } });
  if (session && !session.revokedAt) {
    await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  }
  return session;
}

export function setRefreshCookie(res: NextResponse, refreshToken: string) {
  res.cookies.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: COOKIE_PATH,
    maxAge: REFRESH_TOKEN_TTL_SECONDS,
  });
}

export function clearRefreshCookie(res: NextResponse) {
  res.cookies.set(REFRESH_COOKIE, "", {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: COOKIE_PATH,
    maxAge: 0,
  });
}

export function tokenBody(accessToken: string) {
  return { accessToken, tokenType: "Bearer", expiresIn: ACCESS_TOKEN_TTL_SECONDS };
}

/**
 * Proteksi CSRF untuk endpoint yang memakai cookie (refresh/logout):
 * header Origin wajib berasal dari dashboard yang diizinkan.
 */
export function assertTrustedOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || !corsOrigins().includes(origin)) throw errors.forbidden("Origin tidak diizinkan.");
}
