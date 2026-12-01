import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { getEmergency } from "@/modules/emergencies/emergency.service";

// GET /api/v1/emergencies/:id — detail peringatan darurat.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await getEmergency(user, parseId((await params).id)));
});
