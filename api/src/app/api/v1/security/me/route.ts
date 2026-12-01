import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { currentShiftOf } from "@/modules/security/shift.service";

// GET /api/v1/security/me — khusus satpam: { onDuty, shift } tugas yang sedang berjalan (shift null bila tidak bertugas).
// Tombol "Saya tangani" / "Selesai" di darurat hanya aktif saat onDuty = true.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  if (user.role !== "SECURITY") throw errors.forbidden("Khusus akun satpam.");
  const shift = await currentShiftOf(user.id);
  return NextResponse.json({ onDuty: shift !== null, shift });
});
