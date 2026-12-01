import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { periodSchema } from "@/modules/finance/finance.schema";
import { closePeriod } from "@/modules/finance/report.service";

// POST /api/v1/finance/reports/:period/close — tutup buku (Ketua RT), berurutan dari bulan terlama; transaksi bulan itu terkunci.
export const POST = handler<{ period: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const period = periodSchema.parse((await params).period);
  return NextResponse.json(await closePeriod(user, period, actorFrom(req, user.id)));
});
