import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { parseBody } from "@/lib/validation";
import { readNotificationsSchema } from "@/modules/warga/warga.schema";
import { markNotificationsRead } from "@/modules/notifications/notification.service";

// POST /api/v1/warga/notifications/read — { ids?: [...] }. Tanpa `ids` = tandai semua dibaca.
export const POST = handler(async (req) => {
  const warga = await requireWarga(req, { allowUnverified: true });
  const { ids } = await parseBody(req, readNotificationsSchema);
  return NextResponse.json(await markNotificationsRead(warga, ids));
});
