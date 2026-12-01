import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseQuery, paginationSchema } from "@/lib/validation";
import { listActivity } from "@/modules/account/account.service";

// GET /api/v1/me/activity?page=&pageSize= — log aktivitas pengurus (terbaru di atas) beserta nama pelakunya.
// Ketua/Admin RW: semua pengurus (`meta.all = true`); pengurus lain: aktivitas sendiri.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  const { page, pageSize } = parseQuery(req, paginationSchema);
  return NextResponse.json(await listActivity(user, page, pageSize));
});
