import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { requireWarga, wargaActorFrom } from "@/lib/auth/warga";
import { allowed, record } from "@/lib/rate-limit";
import { parseBody, parseQuery } from "@/lib/validation";
import { createEmergencySchema, listEmergenciesQuery } from "@/modules/emergencies/emergency.schema";
import { createEmergency, listEmergenciesForWarga } from "@/modules/emergencies/emergency.service";

// GET /api/v1/warga/emergencies?status=&page=&pageSize= — peringatan darurat se-RW (aktif di atas); `mine` = milik keluarga ini.
export const GET = handler(async (req) => {
  const warga = await requireWarga(req);
  return NextResponse.json(await listEmergenciesForWarga(warga, parseQuery(req, listEmergenciesQuery)));
});

// POST /api/v1/warga/emergencies — { category: HEALTH|FIRE|THEFT|OTHER, message? } (message wajib untuk OTHER).
// Push darurat ke semua warga se-RW. Hanya akun yang sudah disetujui RT; satu peringatan aktif per KK;
// maks. 3 peringatan terkirim per jam (permintaan yang gagal — 409/422 — tidak dihitung).
const LIMIT = 3;
const WINDOW_MS = 60 * 60_000;
export const POST = handler(async (req) => {
  const warga = await requireWarga(req);
  const key = `emergency:${warga.accountId}`;
  if (!allowed(key, LIMIT, WINDOW_MS)) {
    throw errors.tooManyRequests("Terlalu banyak peringatan darurat dalam satu jam. Hubungi pengurus RT langsung.");
  }
  const input = await parseBody(req, createEmergencySchema);
  const created = await createEmergency(warga, input, wargaActorFrom(req, warga));
  record(key, WINDOW_MS);
  return NextResponse.json(created, { status: 201 });
});
