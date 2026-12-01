import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { dismissResetRequest } from "@/modules/warga/password-reset.service";

// POST /api/v1/households/password-requests/:id/dismiss — abaikan permintaan (Ketua & Sekretaris RT).
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  await dismissResetRequest(user, parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
