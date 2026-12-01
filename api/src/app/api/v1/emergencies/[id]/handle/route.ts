import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { handleEmergency } from "@/modules/emergencies/emergency.service";

// POST /api/v1/emergencies/:id/handle — "Saya tangani": status ACTIVE → HANDLING (409 EMERGENCY_HANDLED bila sudah ditangani orang lain).
// Boleh: satpam yang sedang bertugas (semua RT), pengurus RW, pengurus RT tempat kejadian, atau pengirim.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  return NextResponse.json(await handleEmergency(user, id, actorFrom(req, user.id)));
});
