import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseBody } from "@/lib/validation";
import { readNotificationsSchema } from "@/modules/warga/warga.schema";
import { markStaffNotificationsRead } from "@/modules/notifications/staff-notification.service";

// POST /api/v1/me/notifications/read — { ids? }. Tanpa `ids` = tandai semua dibaca.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const { ids } = await parseBody(req, readNotificationsSchema);
  return NextResponse.json(await markStaffNotificationsRead(user, ids));
});
