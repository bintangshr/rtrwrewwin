import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { duplicateTemplate } from "@/modules/letter-templates/letter-template.service";

// POST /api/v1/letter-templates/:id/duplicate — salinan template (dibuat nonaktif).
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireRwFull(user);
  return NextResponse.json(await duplicateTemplate(parseId((await params).id), actorFrom(req, user.id)), { status: 201 });
});
