import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { createDueRateSchema } from "@/modules/finance/finance.schema";
import { createDueRate } from "@/modules/finance/due.service";

// POST /api/v1/finance/dues/:id/rates — { effectiveFrom: "YYYY-MM", amounts: [{ rtId, amount }] }. Nominal baru per RT.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  return NextResponse.json(await createDueRate(user, id, await parseBody(req, createDueRateSchema), actorFrom(req, user.id)), { status: 201 });
});
