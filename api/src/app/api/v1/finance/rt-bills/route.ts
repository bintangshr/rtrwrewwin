import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { myBills } from "@/modules/finance/due.service";

// GET /api/v1/finance/rt-bills — pengurus RT (izin "Bayar tagihan RW"): tagihan dari RW untuk RT-nya, tunggakan,
// riwayat setoran, dan rekening tujuan (payTo).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await myBills(user));
});
