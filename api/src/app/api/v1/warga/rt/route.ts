import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { wargaRtInfo } from "@/modules/warga/warga-home.service";

// GET /api/v1/warga/rt — info RT/RW dan kontak pengurus RT yang aktif (nama, jabatan, No. HP, tautan WhatsApp).
export const GET = handler(async (req) => {
  const warga = await requireWarga(req);
  return NextResponse.json(await wargaRtInfo(warga));
});
