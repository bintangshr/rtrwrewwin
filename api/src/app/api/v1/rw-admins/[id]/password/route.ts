import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { setPasswordSchema } from "@/modules/users/user.schema";
import { setRwAdminPassword } from "@/modules/rw-admins/rw-admin.service";

// PUT /api/v1/rw-admins/:id/password — atur password baru; semua sesi akun itu dikeluarkan.
export const PUT = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const id = parseId((await params).id);
  const { password } = await parseBody(req, setPasswordSchema);
  await setRwAdminPassword(id, password, actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
