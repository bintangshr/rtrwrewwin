import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireSecurityManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { updateShiftSchema } from "@/modules/security/security.schema";
import { deleteShift, updateShift } from "@/modules/security/shift.service";

type Params = { id: string };

// PATCH /api/v1/security/shifts/:id — ubah satpam / jam / RT / catatan (tugas yang sudah selesai tidak bisa diubah).
export const PATCH = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireSecurityManager(user);
  const id = parseId((await params).id);
  const input = await parseBody(req, updateShiftSchema);
  return NextResponse.json(await updateShift(id, input, actorFrom(req, user.id)));
});

// DELETE /api/v1/security/shifts/:id — batalkan tugas jaga; satpam diberi tahu.
export const DELETE = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireSecurityManager(user);
  await deleteShift(parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
