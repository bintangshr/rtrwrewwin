import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { onDutyForRt } from "@/modules/security/shift.service";

// GET /api/v1/warga/security/on-duty — satpam yang sedang menjaga RT warga ini (current) dan tugas berikutnya dalam 24 jam (next).
// Berisi nama, No. HP (boleh dihubungi warga), jam tugas, dan RT yang dijaga.
export const GET = handler(async (req) => {
  const warga = await requireWarga(req);
  return NextResponse.json(await onDutyForRt(warga.rtId));
});
