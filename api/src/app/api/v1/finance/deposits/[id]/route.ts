import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { getDeposit } from "@/modules/finance/deposit.service";

// GET /api/v1/finance/deposits/:id
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await getDeposit(user, parseId((await params).id)));
});
