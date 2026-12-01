import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { membersSchema } from "@/modules/households/household.schema";
import { replaceMembersByStaff } from "@/modules/households/household.service";

// PUT /api/v1/households/:id/members — ganti seluruh daftar anggota keluarga { members: [...] }.
export const PUT = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  const id = parseId((await params).id);
  const input = await parseBody(req, membersSchema);
  return NextResponse.json(await replaceMembersByStaff(user, id, input, actorFrom(req, user.id)));
});
