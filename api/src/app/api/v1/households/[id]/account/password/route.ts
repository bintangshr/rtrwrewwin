import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { setPasswordSchema } from "@/modules/users/user.schema";
import { resetWargaPassword } from "@/modules/households/household.service";

// PUT /api/v1/households/:id/account/password — RT mengatur password baru akun warga;
// semua sesi warga dicabut dan warga wajib menggantinya lagi saat login.
export const PUT = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  const id = parseId((await params).id);
  const { password } = await parseBody(req, setPasswordSchema);
  await resetWargaPassword(user, id, password, actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
