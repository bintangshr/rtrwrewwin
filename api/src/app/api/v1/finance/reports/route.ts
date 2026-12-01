import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseQuery } from "@/lib/validation";
import { reportsQuery } from "@/modules/finance/finance.schema";
import { financeReports } from "@/modules/finance/report.service";

// GET /api/v1/finance/reports?year= — laporan per bulan (saldo awal, masuk, keluar, saldo akhir, status tutup buku).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await financeReports(user, parseQuery(req, reportsQuery).year));
});
