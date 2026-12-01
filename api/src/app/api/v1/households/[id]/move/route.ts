import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { moveHouseholdSchema } from "@/modules/households/household.schema";
import { moveHousehold } from "@/modules/households/household.service";

// POST /api/v1/households/:id/move — tandai pindah { movedAt?, note }; data diarsipkan, akun warga nonaktif.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  const id = parseId((await params).id);
  const input = await parseBody(req, moveHouseholdSchema);
  return NextResponse.json(await moveHousehold(user, id, input, actorFrom(req, user.id)));
});
