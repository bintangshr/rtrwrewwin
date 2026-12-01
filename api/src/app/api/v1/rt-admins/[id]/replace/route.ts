import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { replaceRtAdminSchema } from "@/modules/rt-admins/rt-admin.schema";
import { replaceRtAdmin } from "@/modules/rt-admins/rt-admin.service";

// POST /api/v1/rt-admins/:id/replace — ganti pengurus: akun lama nonaktif, akun baru dibuat.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const input = await parseBody(req, replaceRtAdminSchema);
  return NextResponse.json(await replaceRtAdmin(user, id, input, actorFrom(req, user.id)), { status: 201 });
});
