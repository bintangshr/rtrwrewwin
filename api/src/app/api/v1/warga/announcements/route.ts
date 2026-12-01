import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { paginationSchema, parseQuery } from "@/lib/validation";
import { announcementCategory } from "@/modules/announcements/announcement.schema";
import { listMyAnnouncements } from "@/modules/announcements/announcement-warga.service";

// GET /api/v1/warga/announcements?category=&page=&pageSize= — pengumuman untuk RT keluarga ini; meta.unread = belum dibaca.
export const GET = handler(async (req) => {
  const warga = await requireWarga(req);
  const { page, pageSize, category } = parseQuery(req, paginationSchema.extend({ category: announcementCategory.optional() }));
  return NextResponse.json(await listMyAnnouncements(warga, page, pageSize, category));
});
