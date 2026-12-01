import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { buildMe } from "@/lib/me";
import { parseBody } from "@/lib/validation";
import { updateProfileSchema } from "@/modules/account/account.schema";
import { updateProfile } from "@/modules/account/account.service";

// GET /api/v1/me — profil, peran, RT, izin, dan modul yang tampil.
export const GET = handler(async (req) => {
  const user = await requireUser(req, { allowPendingPasswordChange: true });
  return NextResponse.json(await buildMe(user));
});

// PATCH /api/v1/me — ubah profil sendiri { name, email, theme }. No. HP & username hanya lewat Admin RW.
export const PATCH = handler(async (req) => {
  const user = await requireUser(req);
  const input = await parseBody(req, updateProfileSchema);
  return NextResponse.json(await updateProfile(user, input, actorFrom(req, user.id)));
});
