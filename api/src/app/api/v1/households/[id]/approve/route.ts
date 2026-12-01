import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { approveRegistration } from "@/modules/households/household.service";

// POST /api/v1/households/:id/approve — setujui pendaftaran dari aplikasi (Admin RW / Ketua / Sekretaris RT). Warga mendapat notifikasi.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  return NextResponse.json(await approveRegistration(user, parseId((await params).id), actorFrom(req, user.id)));
});
