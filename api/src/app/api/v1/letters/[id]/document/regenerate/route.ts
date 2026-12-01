import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { regenerateDocument } from "@/modules/letters/letter.service";

// POST /api/v1/letters/:id/document/regenerate — buat ulang dokumen final (RW/RT yang berhak akses surat).
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await regenerateDocument(user, parseId((await params).id), actorFrom(req, user.id)));
});
