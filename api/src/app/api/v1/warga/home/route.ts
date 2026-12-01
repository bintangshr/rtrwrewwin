import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { wargaHome } from "@/modules/warga/warga-home.service";

// GET /api/v1/warga/home — ringkasan beranda: kelengkapan data KK, surat, pengaduan, pengumuman & notifikasi belum dibaca.
export const GET = handler(async (req) => {
  const warga = await requireWarga(req, { allowUnverified: true });
  return NextResponse.json(await wargaHome(warga));
});
