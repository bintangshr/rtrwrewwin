import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireSecurityManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { copyWeekSchema } from "@/modules/security/security.schema";
import { copyWeek } from "@/modules/security/shift.service";

// POST /api/v1/security/shifts/copy-week — { from, to }: salin jadwal 7 hari mulai `from` ke 7 hari mulai `to`.
// → { created, skipped: [{ guard, shift, reason }], data } (dilewati: satpam nonaktif, waktu lewat, bentrok).
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  requireSecurityManager(user);
  const input = await parseBody(req, copyWeekSchema);
  return NextResponse.json(await copyWeek(input, actorFrom(req, user.id)));
});
