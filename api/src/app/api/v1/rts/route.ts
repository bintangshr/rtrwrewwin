import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { listRts } from "@/modules/rts/rt.service";

// GET /api/v1/rts — daftar RT beserta pengurus aktif. Admin RT hanya melihat RT-nya sendiri.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json({ data: await listRts(user) });
});
