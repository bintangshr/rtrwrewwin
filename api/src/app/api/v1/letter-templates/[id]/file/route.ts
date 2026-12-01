import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { readMultipart } from "@/lib/upload";
import { MAX_DOCX_BYTES } from "@/modules/letter-templates/docx";
import { replaceTemplateFile } from "@/modules/letter-templates/letter-template.service";

// PUT /api/v1/letter-templates/:id/file — ganti file .docx (multipart, field "file").
export const PUT = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const id = parseId((await params).id);
  const { file } = await readMultipart(req, { maxBytes: MAX_DOCX_BYTES });
  return NextResponse.json(await replaceTemplateFile(id, file!, actorFrom(req, user.id)));
});
