import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireSecurityManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { setPasswordSchema } from "@/modules/users/user.schema";
import { setGuardPassword } from "@/modules/security/guard.service";

// PUT /api/v1/security/guards/:id/password — { password } atur password baru; semua sesi satpam itu dikeluarkan.
export const PUT = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireSecurityManager(user);
  const id = parseId((await params).id);
  const { password } = await parseBody(req, setPasswordSchema);
  await setGuardPassword(id, password, actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
