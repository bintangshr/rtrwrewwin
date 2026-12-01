import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireIdentityViewer } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { getHouseholdIdentity } from "@/modules/households/household.service";

// GET /api/v1/households/:id/identity — NIK & No. KK lengkap.
// Admin RW / Ketua / Sekretaris RT; setiap akses tercatat di audit log.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireIdentityViewer(user);
  const id = parseId((await params).id);
  const res = NextResponse.json(await getHouseholdIdentity(user, id, actorFrom(req, user.id)));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
});
