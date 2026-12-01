import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { readMultipart } from "@/lib/upload";
import { MAX_DOCX_BYTES } from "@/modules/letter-templates/docx";
import { uploadTemplateSchema } from "@/modules/letter-templates/letter-template.schema";
import { createFromDocx } from "@/modules/letter-templates/letter-template.service";

// POST /api/v1/letter-templates/upload — unggah .docx (multipart: file, name, flow, description?).
// Penanda [..] dideteksi otomatis; variabel non-standar menjadi isian warga.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const { file, fields } = await readMultipart(req, { maxBytes: MAX_DOCX_BYTES });
  const input = uploadTemplateSchema.parse(fields);
  return NextResponse.json(await createFromDocx(input, file!, actorFrom(req, user.id)), { status: 201 });
});
