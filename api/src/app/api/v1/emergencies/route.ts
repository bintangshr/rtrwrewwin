import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { allowed, record } from "@/lib/rate-limit";
import { parseBody, parseQuery } from "@/lib/validation";
import { createStaffEmergencySchema, listEmergenciesQuery } from "@/modules/emergencies/emergency.schema";
import { createStaffEmergency, listEmergencies } from "@/modules/emergencies/emergency.service";

// GET /api/v1/emergencies?status=&rtId=&page=&pageSize= — peringatan darurat (aktif di atas); meta.active = jumlah aktif.
// `canCancel` = pengirim sendiri (satu tombol, notifikasi "Dibatalkan").
// `canResolve`/`canHandle` = pengurus RW, RT tempat kejadian, atau satpam bertugas — bukan pengirim.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listEmergencies(user, parseQuery(req, listEmergenciesQuery)));
});

// POST /api/v1/emergencies — pengurus menekan tombol darurat tanpa akun warga: { category, message?, location }.
// Lokasi wajib; nama, jabatan & No. HP pengurus ikut dikirim. Satu peringatan aktif per pengurus; maks. 3 terkirim per jam.
const LIMIT = 3;
const WINDOW_MS = 60 * 60_000;
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const key = `emergency-staff:${user.id}`;
  if (!allowed(key, LIMIT, WINDOW_MS)) {
    throw errors.tooManyRequests("Terlalu banyak peringatan darurat dalam satu jam.");
  }
  const input = await parseBody(req, createStaffEmergencySchema);
  const created = await createStaffEmergency(user, input, actorFrom(req, user.id));
  record(key, WINDOW_MS);
  return NextResponse.json(created, { status: 201 });
});
