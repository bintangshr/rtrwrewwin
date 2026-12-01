import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga, wargaActorFrom } from "@/lib/auth/warga";
import { parseId } from "@/lib/validation";
import { cancelEmergency } from "@/modules/emergencies/emergency.service";

// POST /api/v1/warga/emergencies/:id/cancel — pengirim membatalkan; warga lain diberi tahu.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const warga = await requireWarga(req);
  return NextResponse.json(await cancelEmergency(warga, parseId((await params).id), wargaActorFrom(req, warga)));
});
