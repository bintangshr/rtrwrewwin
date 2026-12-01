import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { updateRwAdminSchema } from "@/modules/rw-admins/rw-admin.schema";
import { deleteRwAdmin, getRwAdmin, updateRwAdmin } from "@/modules/rw-admins/rw-admin.service";

type Params = { id: string };

// GET /api/v1/rw-admins/:id
export const GET = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireRwFull(user);
  return NextResponse.json(await getRwAdmin(parseId((await params).id)));
});

// PATCH /api/v1/rw-admins/:id — ubah profil / aktif-nonaktif.
export const PATCH = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const id = parseId((await params).id);
  const input = await parseBody(req, updateRwAdminSchema);
  return NextResponse.json(await updateRwAdmin(id, input, actorFrom(req, user.id)));
});

// DELETE /api/v1/rw-admins/:id — hapus (soft delete).
export const DELETE = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireRwFull(user);
  await deleteRwAdmin(parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
