import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { versionSchema } from "@/modules/finance/finance.schema";
import { approveDeposit } from "@/modules/finance/deposit.service";

// POST /api/v1/finance/deposits/:id/approve — { version }. Setujui setoran yang dikirim RT: lunas & masuk kas RW (tanggal verifikasi).
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { version } = await parseBody(req, versionSchema);
  return NextResponse.json(await approveDeposit(user, id, version, actorFrom(req, user.id)));
});
