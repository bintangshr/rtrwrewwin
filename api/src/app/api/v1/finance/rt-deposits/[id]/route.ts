import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { cancelMyDeposit } from "@/modules/finance/deposit.service";

// DELETE /api/v1/finance/rt-deposits/:id — batalkan kiriman yang belum diverifikasi RW.
export const DELETE = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  await cancelMyDeposit(user, parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
