import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { setPasswordSchema } from "@/modules/users/user.schema";
import { setRtAdminPassword } from "@/modules/rt-admins/rt-admin.service";

// PUT /api/v1/rt-admins/:id/password — atur password baru; semua sesi akun itu dikeluarkan.
// TODO: kirim tautan reset via WhatsApp setelah Notif Worker tersedia.
export const PUT = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { password } = await parseBody(req, setPasswordSchema);
  await setRtAdminPassword(user, id, password, actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
