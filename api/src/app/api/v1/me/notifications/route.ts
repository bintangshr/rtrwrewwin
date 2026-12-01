import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { paginationSchema, parseQuery } from "@/lib/validation";
import { listStaffNotifications } from "@/modules/notifications/staff-notification.service";

// GET /api/v1/me/notifications?page=&pageSize= — kotak notifikasi pengurus (terbaru di atas); meta.unread = belum dibaca.
// type: EMERGENCY_NEW | LETTER_WAITING | COMPLAINT_NEW | DEPOSIT_SUBMITTED | REGISTRATION_NEW | PASSWORD_RESET_REQUEST; refId = id terkait.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  const { page, pageSize } = parseQuery(req, paginationSchema);
  return NextResponse.json(await listStaffNotifications(user, page, pageSize));
});
