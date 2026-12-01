import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId, parseQuery } from "@/lib/validation";
import { dueStatusQuery } from "@/modules/finance/finance.schema";
import { dueStatus } from "@/modules/finance/due.service";

// GET /api/v1/finance/dues/:id/status?year= — status setoran per RT + ringkasan tunggakan.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await dueStatus(user, parseId((await params).id), parseQuery(req, dueStatusQuery)));
});
