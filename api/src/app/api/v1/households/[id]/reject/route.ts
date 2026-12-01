import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { rejectRegistrationSchema } from "@/modules/households/household.schema";
import { rejectRegistration } from "@/modules/households/household.service";

// POST /api/v1/households/:id/reject — { reason }. Tolak pendaftaran dari aplikasi (Admin RW / Ketua / Sekretaris RT);
// sesi warga dicabut dan alasannya tampil saat login. Nomor HP bisa dipakai mendaftar ulang.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  const id = parseId((await params).id);
  const { reason } = await parseBody(req, rejectRegistrationSchema);
  return NextResponse.json(await rejectRegistration(user, id, reason, actorFrom(req, user.id)));
});
