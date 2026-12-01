import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { createDueSchema } from "@/modules/finance/finance.schema";
import { createDue, listDues } from "@/modules/finance/due.service";

// GET /api/v1/finance/dues — iuran setoran RT ke RW + ringkasan periode berjalan (Admin RW).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listDues(user));
});

// POST /api/v1/finance/dues — buat iuran: { name, description?, schedule: MONTHLY|YEARLY|ONCE, startPeriod, endPeriod?,
// dueDay? (MONTHLY/YEARLY), dueMonth? (YEARLY), dueDate? (ONCE), amounts: [{ rtId, amount }] }.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await createDue(user, await parseBody(req, createDueSchema), actorFrom(req, user.id)), { status: 201 });
});
