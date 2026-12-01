import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { wargaProfile } from "@/modules/warga/warga.service";

// GET /api/v1/warga/me — status akun + data KK sendiri (bisa diakses sebelum ganti password awal).
export const GET = handler(async (req) => {
  const warga = await requireWarga(req, { allowPendingPasswordChange: true });
  return NextResponse.json(await wargaProfile(warga));
});
