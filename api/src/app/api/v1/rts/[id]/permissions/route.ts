import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { updatePermissionsSchema } from "@/modules/rts/rt.schema";
import { getPermissions, updatePermissions } from "@/modules/rts/rt.service";

type Params = { id: string };

// GET /api/v1/rts/:id/permissions — batas izin dari RW + izin jabatan Sekretaris/Bendahara.
// Admin RW: semua RT. Ketua RT: RT-nya sendiri.
export const GET = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await getPermissions(user, parseId((await params).id)));
});

// PUT /api/v1/rts/:id/permissions — { limit? (khusus RW), SEKRETARIS?, BENDAHARA? }; berlaku langsung tanpa login ulang.
export const PUT = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const input = await parseBody(req, updatePermissionsSchema);
  return NextResponse.json(await updatePermissions(user, id, input, actorFrom(req, user.id)));
});
