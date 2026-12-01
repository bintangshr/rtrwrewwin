import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { changePasswordSchema } from "@/modules/account/account.schema";
import { changeOwnPassword } from "@/modules/account/account.service";

// PUT /api/v1/me/password — { currentPassword, newPassword }. Wajib setelah login pertama / reset oleh Admin RW.
export const PUT = handler(async (req) => {
  const user = await requireUser(req, { allowPendingPasswordChange: true });
  const { currentPassword, newPassword } = await parseBody(req, changePasswordSchema);
  await changeOwnPassword(user, currentPassword, newPassword, actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
