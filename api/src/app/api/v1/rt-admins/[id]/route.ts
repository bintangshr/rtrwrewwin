import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { updateRtAdminSchema } from "@/modules/rt-admins/rt-admin.schema";
import { deleteRtAdmin, getRtAdmin, updateRtAdmin } from "@/modules/rt-admins/rt-admin.service";

type Params = { id: string };

// GET /api/v1/rt-admins/:id
export const GET = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await getRtAdmin(user, parseId((await params).id)));
});

// PATCH /api/v1/rt-admins/:id — ubah profil / aktif-nonaktif; staf: juga title & permissions.
// Admin RW, atau Ketua RT untuk pengurus RT-nya (bukan akun Ketua).
export const PATCH = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const input = await parseBody(req, updateRtAdminSchema);
  return NextResponse.json(await updateRtAdmin(user, id, input, actorFrom(req, user.id)));
});

// DELETE /api/v1/rt-admins/:id — hapus (soft delete), sesi & TTD dinonaktifkan.
export const DELETE = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  await deleteRtAdmin(user, parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
