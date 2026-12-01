import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { voidSchema } from "@/modules/finance/finance.schema";
import { voidDeposit } from "@/modules/finance/deposit.service";

// POST /api/v1/finance/deposits/:id/void — { version, note }. Batalkan setoran yang salah catat.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { version, note } = await parseBody(req, voidSchema);
  return NextResponse.json(await voidDeposit(user, id, version, note, actorFrom(req, user.id)));
});
