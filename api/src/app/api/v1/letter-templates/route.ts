import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseQuery } from "@/lib/validation";
import { createEditorTemplateSchema, listTemplatesQuery } from "@/modules/letter-templates/letter-template.schema";
import { createFromEditor, listTemplates } from "@/modules/letter-templates/letter-template.service";

// GET /api/v1/letter-templates?q=&active=&source=DOCX|EDITOR&page=&pageSize= — daftar template (Admin RW).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  return NextResponse.json(await listTemplates(parseQuery(req, listTemplatesQuery)));
});

// POST /api/v1/letter-templates — buat template dari editor { name, description?, flow, htmlBody }.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const input = await parseBody(req, createEditorTemplateSchema);
  return NextResponse.json(await createFromEditor(input, actorFrom(req, user.id)), { status: 201 });
});
