import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { listOnDuty } from "@/modules/security/shift.service";

// GET /api/v1/security/on-duty — satpam yang sedang bertugas saat ini (semua pengurus & satpam).
export const GET = handler(async (req) => {
  await requireUser(req);
  return NextResponse.json(await listOnDuty());
});
