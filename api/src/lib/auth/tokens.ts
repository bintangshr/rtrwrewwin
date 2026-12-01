import { SignJWT, jwtVerify } from "jose";
import { env } from "../env";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 menit
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 hari

const secret = () => Buffer.from(env().JWT_ACCESS_SECRET, "base64");

/**
 * "staff" = pengurus RW/RT (dashboard), "warga" = aplikasi mobile warga.
 * Token dari satu audience ditolak di endpoint audience lain.
 */
export type TokenAudience = "staff" | "warga";

export type AccessClaims = { sub: string; sid: string };

export function signAccessToken(claims: AccessClaims, audience: TokenAudience) {
  return new SignJWT({ sid: claims.sid })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .setIssuer("rw08-api")
    .sign(secret());
}

export async function verifyAccessToken(token: string, audience: TokenAudience): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: "rw08-api", audience, algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") return null;
    return { sub: payload.sub, sid: payload.sid };
  } catch {
    return null;
  }
}

/** Ambil token dari header `Authorization: Bearer <token>`. */
export function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^(Bearer)\s+(\S+)/i.exec(header.trim());
  return match?.[2] ?? null;
}
