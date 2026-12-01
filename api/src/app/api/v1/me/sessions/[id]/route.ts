import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { revokeSession } from "@/modules/account/account.service";

// DELETE /api/v1/me/sessions/:id — keluarkan satu sesi milik sendiri.
export const DELETE = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  await revokeSession(user, parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
