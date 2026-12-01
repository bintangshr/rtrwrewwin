import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { parseId } from "@/lib/validation";
import { getEmergencyForWarga } from "@/modules/emergencies/emergency.service";

// GET /api/v1/warga/emergencies/:id — detail peringatan (dibuka dari notifikasi, refId).
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const warga = await requireWarga(req);
  return NextResponse.json(await getEmergencyForWarga(warga, parseId((await params).id)));
});
