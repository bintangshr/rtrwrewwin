import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { updateDueSchema } from "@/modules/finance/finance.schema";
import { deleteDue, getDue, updateDue } from "@/modules/finance/due.service";

type Params = { id: string };

// GET /api/v1/finance/dues/:id — detail iuran + riwayat nominal per RT.
export const GET = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await getDue(user, parseId((await params).id)));
});

// PATCH /api/v1/finance/dues/:id — { version, name?, description?, endPeriod?, dueDay?, dueDate? }.
export const PATCH = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  return NextResponse.json(await updateDue(user, id, await parseBody(req, updateDueSchema), actorFrom(req, user.id)));
});

// DELETE /api/v1/finance/dues/:id — hapus iuran yang belum pernah disetor (yang sudah, hentikan lewat endPeriod).
export const DELETE = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  await deleteDue(user, parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
