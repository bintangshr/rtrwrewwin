import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireSecurityManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseQuery } from "@/lib/validation";
import { createShiftSchema, listShiftsQuery } from "@/modules/security/security.schema";
import { createShift, listShifts } from "@/modules/security/shift.service";

// GET /api/v1/security/shifts?from=&to=&guardId= — jadwal jaga yang beririsan dengan rentang (ISO, maks. 62 hari).
// Ketua RW / PIC Keamanan: semua satpam. Satpam: jadwalnya sendiri (guardId diabaikan).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listShifts(user, parseQuery(req, listShiftsQuery)));
});

// POST /api/v1/security/shifts — { guardId, startsAt, endsAt, allRts, rtIds?, note? }; satpam diberi tahu lewat push.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  requireSecurityManager(user);
  const input = await parseBody(req, createShiftSchema);
  return NextResponse.json(await createShift(input, actorFrom(req, user.id)), { status: 201 });
});
