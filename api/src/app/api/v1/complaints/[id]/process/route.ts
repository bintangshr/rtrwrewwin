import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { processSchema } from "@/modules/complaints/complaint.schema";
import { processComplaint } from "@/modules/complaints/complaint.service";

// POST /api/v1/complaints/:id/process — { version, note? }. Baru → Diproses (pengurus RT terkait).
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { version, note } = await parseBody(req, processSchema);
  return NextResponse.json(await processComplaint(user, id, version, note, actorFrom(req, user.id)));
});
