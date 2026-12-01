import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { rejectSchema } from "@/modules/complaints/complaint.schema";
import { rejectComplaint } from "@/modules/complaints/complaint.service";

// POST /api/v1/complaints/:id/reject — { version, note } (alasan wajib).
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { version, note } = await parseBody(req, rejectSchema);
  return NextResponse.json(await rejectComplaint(user, id, version, note, actorFrom(req, user.id)));
});
