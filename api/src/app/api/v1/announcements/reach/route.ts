import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseQuery } from "@/lib/validation";
import { reachQuery } from "@/modules/announcements/announcement.schema";
import { estimateReach } from "@/modules/announcements/announcement.service";

// GET /api/v1/announcements/reach?targetAll=true | ?rtIds=id1,id2 — perkiraan jumlah KK penerima sebelum terbit.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await estimateReach(user, parseQuery(req, reachQuery)));
});
