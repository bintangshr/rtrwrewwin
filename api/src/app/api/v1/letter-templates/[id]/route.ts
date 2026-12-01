import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { updateTemplateSchema } from "@/modules/letter-templates/letter-template.schema";
import { deleteTemplate, getTemplate, updateTemplate } from "@/modules/letter-templates/letter-template.service";

type Params = { id: string };

// GET /api/v1/letter-templates/:id — detail (+ htmlBody untuk template editor).
export const GET = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireRwFull(user);
  return NextResponse.json(await getTemplate(parseId((await params).id)));
});

// PATCH /api/v1/letter-templates/:id — { name, description, flow, active, htmlBody (editor), fields }.
export const PATCH = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const id = parseId((await params).id);
  const input = await parseBody(req, updateTemplateSchema);
  return NextResponse.json(await updateTemplate(id, input, actorFrom(req, user.id)));
});

// DELETE /api/v1/letter-templates/:id — hapus (soft); surat yang sudah dibuat tidak ikut terhapus.
export const DELETE = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireRwFull(user);
  await deleteTemplate(parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
