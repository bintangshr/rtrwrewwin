import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { financeSummary } from "@/modules/finance/report.service";

// GET /api/v1/finance/summary — saldo kas, pemasukan/pengeluaran bulan ini, arus kas 6 bulan, ringkasan tunggakan setoran RT (Admin RW).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await financeSummary(user));
});
