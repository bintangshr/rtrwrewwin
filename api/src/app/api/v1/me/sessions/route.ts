import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { listSessions, revokeOtherSessions } from "@/modules/account/account.service";

// GET /api/v1/me/sessions — daftar sesi aktif; `current: true` = perangkat ini.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listSessions(user));
});

// DELETE /api/v1/me/sessions — keluar dari semua perangkat lain.
export const DELETE = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await revokeOtherSessions(user, actorFrom(req, user.id)));
});
