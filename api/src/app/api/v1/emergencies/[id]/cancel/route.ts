import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { cancelStaffEmergency } from "@/modules/emergencies/emergency.service";

// POST /api/v1/emergencies/:id/cancel — pengurus membatalkan peringatan yang ia kirim sendiri; warga diberi tahu.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await cancelStaffEmergency(user, parseId((await params).id), actorFrom(req, user.id)));
});
