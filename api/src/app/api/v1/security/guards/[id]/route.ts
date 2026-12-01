import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireSecurityManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { updateGuardSchema } from "@/modules/security/security.schema";
import { deleteGuard, updateGuard } from "@/modules/security/guard.service";

type Params = { id: string };

// PATCH /api/v1/security/guards/:id — ubah nama / No. HP / username / aktif-nonaktif.
export const PATCH = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireSecurityManager(user);
  const id = parseId((await params).id);
  const input = await parseBody(req, updateGuardSchema);
  return NextResponse.json(await updateGuard(id, input, actorFrom(req, user.id)));
});

// DELETE /api/v1/security/guards/:id — hapus akun (soft delete); jadwal yang belum dimulai ikut dihapus.
export const DELETE = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireSecurityManager(user);
  await deleteGuard(parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
