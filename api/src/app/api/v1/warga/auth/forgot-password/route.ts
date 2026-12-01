import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { hit } from "@/lib/rate-limit";
import { requestMeta } from "@/lib/request";
import { parseBody } from "@/lib/validation";
import { wargaActorFrom } from "@/lib/auth/warga";
import { forgotPasswordSchema } from "@/modules/warga/warga.schema";
import { FORGOT_PASSWORD_MESSAGE, requestPasswordReset } from "@/modules/warga/password-reset.service";

// POST /api/v1/warga/auth/forgot-password — PUBLIK. { phone } → permintaan reset diteruskan ke pengurus RT.
// Respons selalu sama (terdaftar atau tidak) agar tidak bisa dipakai menebak nomor. Maks. 5 per jam per IP, 3 per hari per nomor.
export const POST = handler(async (req) => {
  const ip = requestMeta(req).ip ?? "unknown";
  if (!hit(`forgot:ip:${ip}`, 5, 60 * 60_000)) throw errors.tooManyRequests();
  const { phone } = await parseBody(req, forgotPasswordSchema);
  if (hit(`forgot:phone:${phone.replace(/\D/g, "")}`, 3, 24 * 60 * 60_000)) {
    await requestPasswordReset(phone, wargaActorFrom(req, null));
  }
  return NextResponse.json({ message: FORGOT_PASSWORD_MESSAGE }, { status: 202 });
});
