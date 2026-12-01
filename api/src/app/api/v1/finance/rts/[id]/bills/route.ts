import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { rtBills } from "@/modules/finance/due.service";

// GET /api/v1/finance/rts/:id/bills — tagihan setoran satu RT: yang bisa dicatat, tunggakan, riwayat setoran.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await rtBills(user, parseId((await params).id)));
});
