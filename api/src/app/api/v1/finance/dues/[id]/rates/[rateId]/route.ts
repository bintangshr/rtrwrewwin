import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { deleteDueRate } from "@/modules/finance/due.service";

// DELETE /api/v1/finance/dues/:id/rates/:rateId — hapus nominal yang belum berlaku.
export const DELETE = handler<{ id: string; rateId: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const p = await params;
  return NextResponse.json(await deleteDueRate(user, parseId(p.id), parseId(p.rateId), actorFrom(req, user.id)));
});
