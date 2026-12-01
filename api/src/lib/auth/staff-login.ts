import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError, errors } from "../errors";
import { actorFrom, audit } from "../audit";
import { requestMeta } from "../request";
import { hit, reset } from "../rate-limit";
import { normalizePhone } from "../validation";
import { buildMe } from "../me";
import { verifyAgainstDummy, verifyPassword } from "./password";
import { createSession } from "./session";
import { loadAuthUser } from "./current-user";

// Login pengurus dengan username atau HP + password; dipakai /auth/login (dashboard, cookie)
// dan /auth/mobile/login (aplikasi, refresh token di body).

export const staffLoginSchema = z.object({
  identifier: z.string().trim().min(1, "Username atau nomor HP wajib diisi.").max(64),
  password: z.string().min(1, "Password wajib diisi.").max(128),
});

const LOGIN_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 5 kali per 15 menit

// TODO: verifikasi OTP WhatsApp untuk perangkat baru (/auth/otp) menyusul bersama Notif Worker.
export async function staffLogin(req: NextRequest, identifier: string, password: string, channel: "web" | "mobile", deviceName?: string | null) {
  const { ip } = requestMeta(req);
  const digits = identifier.replace(/[\s\-().]/g, "");
  const identityKey = /^\+?62|^0\d/.test(digits) ? normalizePhone(identifier) : identifier.toLowerCase();
  const limitKey = `login:${ip}:${identityKey}`;
  if (!hit(limitKey, LOGIN_LIMIT, LOGIN_WINDOW_MS)) throw errors.tooManyRequests();

  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [{ username: identifier.toLowerCase() }, { phone: normalizePhone(identifier) }],
    },
  });

  const passwordOk = user ? await verifyPassword(user.passwordHash, password) : await verifyAgainstDummy(password);

  if (!user || !passwordOk) {
    await audit(actorFrom(req, user?.id ?? null), "LOGIN_FAILED", "user", user?.id, { identifier });
    throw errors.unauthorized("Username/HP atau password salah.");
  }

  // Status nonaktif hanya diberitahukan kepada pemilik password yang benar,
  // sehingga orang lain tidak bisa mengetahui akun mana yang dinonaktifkan.
  if (!user.active) {
    await audit(actorFrom(req, user.id), "LOGIN_BLOCKED_INACTIVE", "user", user.id);
    throw new ApiError(403, "ACCOUNT_DISABLED", "Akun Anda dinonaktifkan. Hubungi pengurus RW.");
  }

  // Satpam memakai aplikasi (darurat & jadwal jaga); dashboard tidak punya menu untuknya.
  if (channel === "web" && user.role === "SECURITY") {
    throw new ApiError(403, "APP_ONLY_ACCOUNT", "Akun satpam hanya bisa masuk lewat aplikasi Rewwin di HP.");
  }

  reset(limitKey);
  const { session, accessToken, refreshToken } = await createSession(req, user.id, deviceName);
  await audit(actorFrom(req, user.id), "LOGIN", "session", session.id, deviceName ? { via: "mobile", deviceName } : undefined);

  const me = await buildMe(await loadAuthUser(user.id, session.id));
  return { session, accessToken, refreshToken, me };
}
