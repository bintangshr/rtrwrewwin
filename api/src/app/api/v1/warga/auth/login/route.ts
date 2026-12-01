import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { parseBody } from "@/lib/validation";
import { wargaLoginSchema } from "@/modules/warga/warga.schema";
import { wargaLogin } from "@/modules/warga/warga.service";

// POST /api/v1/warga/auth/login — login aplikasi warga { identifier: No. HP atau NIK, password } (field lama `phone` tetap diterima).
// Response berisi accessToken + refreshToken; bila mustChangePassword = true, warga wajib ganti password dulu.
export const POST = handler(async (req) => {
  const { identifier, password } = await parseBody(req, wargaLoginSchema);
  return NextResponse.json(await wargaLogin(req, identifier, password));
});
