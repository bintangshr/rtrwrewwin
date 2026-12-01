import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { parseId } from "@/lib/validation";
import { readMyAnnouncement } from "@/modules/announcements/announcement-warga.service";

// GET /api/v1/warga/announcements/:id — detail; sekaligus ditandai sudah dibaca oleh KK ini.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const warga = await requireWarga(req);
  return NextResponse.json(await readMyAnnouncement(warga, parseId((await params).id)));
});
