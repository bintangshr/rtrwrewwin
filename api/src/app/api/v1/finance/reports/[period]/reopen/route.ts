import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { periodSchema } from "@/modules/finance/finance.schema";
import { reopenPeriod } from "@/modules/finance/report.service";

// POST /api/v1/finance/reports/:period/reopen — buka kembali bulan terakhir yang ditutup (Ketua RT).
export const POST = handler<{ period: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const period = periodSchema.parse((await params).period);
  return NextResponse.json(await reopenPeriod(user, period, actorFrom(req, user.id)));
});
