import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { resolveEmergencySchema } from "@/modules/emergencies/emergency.schema";
import { resolveEmergency } from "@/modules/emergencies/emergency.service";

// POST /api/v1/emergencies/:id/resolve — { note? } (wajib untuk satpam). Tandai selesai dari ACTIVE/HANDLING; semua warga diberi tahu.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { note } = await parseBody(req, resolveEmergencySchema);
  return NextResponse.json(await resolveEmergency(user, id, note, actorFrom(req, user.id)));
});
