import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { paginationSchema, parseQuery } from "@/lib/validation";
import { listNotifications } from "@/modules/notifications/notification.service";

// GET /api/v1/warga/notifications?page=&pageSize= — kotak notifikasi (terbaru di atas); meta.unread = belum dibaca.
// type: LETTER | COMPLAINT | ANNOUNCEMENT | ACCOUNT | EMERGENCY; refId = id surat/pengaduan/pengumuman/peringatan darurat terkait.
export const GET = handler(async (req) => {
  const warga = await requireWarga(req, { allowUnverified: true });
  const { page, pageSize } = parseQuery(req, paginationSchema);
  return NextResponse.json(await listNotifications(warga, page, pageSize));
});
